package projectrouter

import (
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/QuantumNous/new-api/middleware"
	"github.com/QuantumNous/new-api/model"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// Admin user-usage views for the dashboard.
//
//	GET /api/pr/usage/users              all users with all-time totals (search + pages)
//	GET /api/pr/usage/users/:id/series   one user's usage over a date range, by day or month
//
// All-time spend and request counts come from the users table (kept by
// upstream on every request); tokens, models and time series come from
// upstream's hourly quota_data table.

const (
	usageDefaultPageSize = 20
	usageMaxPageSize     = 100
	seriesMaxRangeDays   = 1100 // about three years
	maxTimezoneOffsetMin = 14 * 60
)

func registerUsageRoutes(g *gin.RouterGroup) {
	admin := g.Group("/usage", middleware.DisableCache(), middleware.AdminAuth())
	admin.GET("/users", listUsersUsage)
	admin.GET("/users/:id/series", getUserUsageSeries)
}

func usageError(c *gin.Context, message string) {
	c.JSON(http.StatusOK, gin.H{"success": false, "message": message})
}

// likePattern escapes LIKE wildcards so a search term matches literally. It uses
// '!' as the escape character because a backslash literal is parsed
// differently by MySQL and PostgreSQL.
func likePattern(keyword string) string {
	escaped := strings.NewReplacer("!", "!!", "%", "!%", "_", "!_").Replace(strings.ToLower(keyword))
	return "%" + escaped + "%"
}

type userUsageRow struct {
	UserID       int    `json:"user_id"`
	Username     string `json:"username"`
	DisplayName  string `json:"display_name"`
	Email        string `json:"email"`
	Group        string `json:"group"`
	Role         int    `json:"role"`
	Status       int    `json:"status"`
	Balance      int    `json:"balance"`
	UsedQuota    int    `json:"used_quota"`
	RequestCount int    `json:"request_count"`
	TokenUsed    int64  `json:"token_used"`
	ModelCount   int64  `json:"model_count"`
	LastUsedAt   int64  `json:"last_used_at"`
	CreatedAt    int64  `json:"created_at"`
}

type usersSummary struct {
	Users        int64 `json:"users"`
	UsedQuota    int64 `json:"used_quota"`
	RequestCount int64 `json:"request_count"`
	Balance      int64 `json:"balance"`
}

type userTokenTotals struct {
	UserID     int   `json:"user_id"`
	TokenUsed  int64 `json:"token_used"`
	ModelCount int64 `json:"model_count"`
	LastUsedAt int64 `json:"last_used_at"`
}

func listUsersUsage(c *gin.Context) {
	page, _ := strconv.Atoi(c.DefaultQuery("p", "1"))
	page = max(page, 1)
	pageSize, _ := strconv.Atoi(c.DefaultQuery("page_size", strconv.Itoa(usageDefaultPageSize)))
	if pageSize <= 0 {
		pageSize = usageDefaultPageSize
	}
	pageSize = min(pageSize, usageMaxPageSize)
	keyword := strings.TrimSpace(c.Query("keyword"))

	filtered := func() *gorm.DB {
		q := model.DB.Model(&model.User{})
		if keyword != "" {
			pattern := likePattern(keyword)
			q = q.Where("LOWER(username) LIKE ? ESCAPE '!' OR LOWER(display_name) LIKE ? ESCAPE '!' OR LOWER(email) LIKE ? ESCAPE '!'",
				pattern, pattern, pattern)
		}
		return q
	}

	var summary usersSummary
	err := filtered().
		Select("COUNT(*) AS users, COALESCE(SUM(used_quota), 0) AS used_quota, COALESCE(SUM(request_count), 0) AS request_count, COALESCE(SUM(quota), 0) AS balance").
		Scan(&summary).Error
	if err != nil {
		usageError(c, "Failed to load users")
		return
	}

	var users []model.User
	err = filtered().
		Order("used_quota DESC").
		Order("id ASC").
		Limit(pageSize).
		Offset((page - 1) * pageSize).
		Find(&users).Error
	if err != nil {
		usageError(c, "Failed to load users")
		return
	}

	rows := make([]userUsageRow, 0, len(users))
	ids := make([]int, 0, len(users))
	for _, user := range users {
		ids = append(ids, user.Id)
		rows = append(rows, userUsageRow{
			UserID:       user.Id,
			Username:     user.Username,
			DisplayName:  user.DisplayName,
			Email:        user.Email,
			Group:        user.Group,
			Role:         user.Role,
			Status:       user.Status,
			Balance:      user.Quota,
			UsedQuota:    user.UsedQuota,
			RequestCount: user.RequestCount,
			CreatedAt:    user.CreatedAt,
		})
	}

	if len(ids) > 0 {
		var totals []userTokenTotals
		err = model.DB.Table("quota_data").
			Select("user_id, SUM(token_used) AS token_used, COUNT(DISTINCT model_name) AS model_count, MAX(created_at) AS last_used_at").
			Where("user_id IN ?", ids).
			Group("user_id").
			Scan(&totals).Error
		if err != nil {
			usageError(c, "Failed to load usage")
			return
		}
		byID := make(map[int]userTokenTotals, len(totals))
		for _, total := range totals {
			byID[total.UserID] = total
		}
		for i := range rows {
			if total, ok := byID[rows[i].UserID]; ok {
				rows[i].TokenUsed = total.TokenUsed
				rows[i].ModelCount = total.ModelCount
				rows[i].LastUsedAt = total.LastUsedAt
			}
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data": gin.H{
			"items":     rows,
			"total":     summary.Users,
			"page":      page,
			"page_size": pageSize,
			"summary":   summary,
		},
	})
}

type usageBucket struct {
	Period         string `json:"period"` // "2026-12-05" (day) or "2026-12" (month), in the viewer's timezone
	StartTimestamp int64  `json:"start_timestamp"`
	RequestCount   int64  `json:"request_count"`
	Quota          int64  `json:"quota"`
	TokenUsed      int64  `json:"token_used"`
}

type usageModelRow struct {
	ModelName    string `json:"model_name"`
	RequestCount int64  `json:"request_count"`
	Quota        int64  `json:"quota"`
	TokenUsed    int64  `json:"token_used"`
}

type hourlyUsage struct {
	CreatedAt    int64
	RequestCount int64
	Quota        int64
	TokenUsed    int64
}

// getUserUsageSeries returns one user's usage between start_timestamp and
// end_timestamp, bucketed by day or month. tz_offset is the browser's
// Date.getTimezoneOffset() in minutes, so buckets match the viewer's calendar.
func getUserUsageSeries(c *gin.Context) {
	userID, err := strconv.Atoi(c.Param("id"))
	if err != nil || userID <= 0 {
		usageError(c, "Invalid user id")
		return
	}
	start, errStart := strconv.ParseInt(c.Query("start_timestamp"), 10, 64)
	end, errEnd := strconv.ParseInt(c.Query("end_timestamp"), 10, 64)
	if errStart != nil || errEnd != nil || start < 0 || end <= start {
		usageError(c, "Invalid time range")
		return
	}
	if end-start > seriesMaxRangeDays*24*3600 {
		usageError(c, "Time range cannot exceed 3 years")
		return
	}
	granularity := c.DefaultQuery("granularity", "day")
	if granularity != "day" && granularity != "month" {
		usageError(c, "Invalid granularity")
		return
	}
	tzOffset, _ := strconv.Atoi(c.DefaultQuery("tz_offset", "0"))
	if tzOffset < -maxTimezoneOffsetMin || tzOffset > maxTimezoneOffsetMin {
		tzOffset = 0
	}
	loc := time.FixedZone("viewer", -tzOffset*60)

	var user model.User
	if err := model.DB.Where("id = ?", userID).First(&user).Error; err != nil {
		usageError(c, "User not found")
		return
	}

	var hourly []hourlyUsage
	err = model.DB.Table("quota_data").
		Select("created_at, SUM(count) AS request_count, SUM(quota) AS quota, SUM(token_used) AS token_used").
		Where("user_id = ? AND created_at >= ? AND created_at <= ?", userID, start, end).
		Group("created_at").
		Order("created_at ASC").
		Scan(&hourly).Error
	if err != nil {
		usageError(c, "Failed to load usage")
		return
	}
	var models []usageModelRow
	err = model.DB.Table("quota_data").
		Select("model_name, SUM(count) AS request_count, SUM(quota) AS quota, SUM(token_used) AS token_used").
		Where("user_id = ? AND created_at >= ? AND created_at <= ?", userID, start, end).
		Group("model_name").
		Order("SUM(quota) DESC").
		Order("model_name ASC").
		Scan(&models).Error
	if err != nil {
		usageError(c, "Failed to load usage")
		return
	}
	if models == nil {
		models = []usageModelRow{}
	}

	buckets := buildUsageBuckets(time.Unix(start, 0).In(loc), time.Unix(end, 0).In(loc), granularity)
	index := make(map[string]int, len(buckets))
	for i, bucket := range buckets {
		index[bucket.Period] = i
	}
	var totals usageBucket
	for _, h := range hourly {
		if i, ok := index[usagePeriod(time.Unix(h.CreatedAt, 0).In(loc), granularity)]; ok {
			buckets[i].RequestCount += h.RequestCount
			buckets[i].Quota += h.Quota
			buckets[i].TokenUsed += h.TokenUsed
		}
		totals.RequestCount += h.RequestCount
		totals.Quota += h.Quota
		totals.TokenUsed += h.TokenUsed
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data": gin.H{
			"user": gin.H{
				"user_id":       user.Id,
				"username":      user.Username,
				"display_name":  user.DisplayName,
				"email":         user.Email,
				"group":         user.Group,
				"status":        user.Status,
				"balance":       user.Quota,
				"used_quota":    user.UsedQuota,
				"request_count": user.RequestCount,
				"created_at":    user.CreatedAt,
			},
			"granularity": granularity,
			"buckets":     buckets,
			"models":      models,
			"totals": gin.H{
				"request_count": totals.RequestCount,
				"quota":         totals.Quota,
				"token_used":    totals.TokenUsed,
			},
		},
	})
}

func usagePeriod(t time.Time, granularity string) string {
	if granularity == "month" {
		return t.Format("2006-01")
	}
	return t.Format("2006-01-02")
}

// buildUsageBuckets returns one empty bucket per day or month from start to
// end, so days or months without usage still appear as zero bars.
func buildUsageBuckets(start, end time.Time, granularity string) []usageBucket {
	cursor := time.Date(start.Year(), start.Month(), start.Day(), 0, 0, 0, 0, start.Location())
	if granularity == "month" {
		cursor = time.Date(start.Year(), start.Month(), 1, 0, 0, 0, 0, start.Location())
	}
	var buckets []usageBucket
	for !cursor.After(end) {
		buckets = append(buckets, usageBucket{
			Period:         usagePeriod(cursor, granularity),
			StartTimestamp: cursor.Unix(),
		})
		if granularity == "month" {
			cursor = cursor.AddDate(0, 1, 0)
		} else {
			cursor = cursor.AddDate(0, 0, 1)
		}
	}
	return buckets
}
