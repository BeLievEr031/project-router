package projectrouter

import (
	"net/http"
	"strconv"
	"strings"

	"github.com/QuantumNous/new-api/middleware"
	"github.com/QuantumNous/new-api/model"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// Per-user usage for the admin dashboard, aggregated from upstream's hourly
// quota_data table (the same source as the User Analytics charts).

const (
	usageMaxRangeSeconds = 366 * 24 * 3600
	usageDefaultPageSize = 20
	usageMaxPageSize     = 100
)

func registerUsageRoutes(g *gin.RouterGroup) {
	admin := g.Group("/usage", middleware.DisableCache(), middleware.AdminAuth())
	admin.GET("/users", listUserUsage)
	admin.GET("/users/:id/models", getUserModelUsage)
}

type userUsageRow struct {
	UserID       int    `json:"user_id"`
	Username     string `json:"username"`
	RequestCount int64  `json:"request_count"`
	Quota        int64  `json:"quota"`
	TokenUsed    int64  `json:"token_used"`
	ModelCount   int64  `json:"model_count"`
	LastUsedAt   int64  `json:"last_used_at"`
	DisplayName  string `json:"display_name"`
	Email        string `json:"email"`
	Balance      int    `json:"balance"`
}

type usageSummary struct {
	Users        int64 `json:"users"`
	RequestCount int64 `json:"request_count"`
	Quota        int64 `json:"quota"`
	TokenUsed    int64 `json:"token_used"`
}

func usageError(c *gin.Context, message string) {
	c.JSON(http.StatusOK, gin.H{"success": false, "message": message})
}

// parseUsageRange reads start_timestamp/end_timestamp (unix seconds).
func parseUsageRange(c *gin.Context) (int64, int64, bool) {
	start, errStart := strconv.ParseInt(c.Query("start_timestamp"), 10, 64)
	end, errEnd := strconv.ParseInt(c.Query("end_timestamp"), 10, 64)
	if errStart != nil || errEnd != nil || start < 0 || end <= start {
		usageError(c, "Invalid time range")
		return 0, 0, false
	}
	if end-start > usageMaxRangeSeconds {
		usageError(c, "Time range cannot exceed 366 days")
		return 0, 0, false
	}
	return start, end, true
}

// likePattern escapes LIKE wildcards so a search term matches literally. It uses
// '!' as the escape character because a backslash literal is parsed
// differently by MySQL and PostgreSQL.
func likePattern(keyword string) string {
	escaped := strings.NewReplacer("!", "!!", "%", "!%", "_", "!_").Replace(strings.ToLower(keyword))
	return "%" + escaped + "%"
}

func listUserUsage(c *gin.Context) {
	start, end, ok := parseUsageRange(c)
	if !ok {
		return
	}
	page, _ := strconv.Atoi(c.DefaultQuery("p", "1"))
	page = max(page, 1)
	pageSize, _ := strconv.Atoi(c.DefaultQuery("page_size", strconv.Itoa(usageDefaultPageSize)))
	if pageSize <= 0 {
		pageSize = usageDefaultPageSize
	}
	pageSize = min(pageSize, usageMaxPageSize)
	keyword := strings.TrimSpace(c.Query("keyword"))

	filtered := func() *gorm.DB {
		q := model.DB.Table("quota_data").Where("created_at >= ? AND created_at <= ?", start, end)
		if keyword != "" {
			q = q.Where("LOWER(username) LIKE ? ESCAPE '!'", likePattern(keyword))
		}
		return q
	}

	var summary usageSummary
	err := filtered().
		Select("COUNT(DISTINCT user_id) AS users, COALESCE(SUM(count), 0) AS request_count, COALESCE(SUM(quota), 0) AS quota, COALESCE(SUM(token_used), 0) AS token_used").
		Scan(&summary).Error
	if err != nil {
		usageError(c, "Failed to load usage")
		return
	}

	var rows []userUsageRow
	err = filtered().
		Select("user_id, MAX(username) AS username, SUM(count) AS request_count, SUM(quota) AS quota, SUM(token_used) AS token_used, COUNT(DISTINCT model_name) AS model_count, MAX(created_at) AS last_used_at").
		Group("user_id").
		Order("SUM(quota) DESC").
		Order("user_id ASC").
		Limit(pageSize).
		Offset((page - 1) * pageSize).
		Scan(&rows).Error
	if err != nil {
		usageError(c, "Failed to load usage")
		return
	}

	if len(rows) > 0 {
		ids := make([]int, 0, len(rows))
		for _, row := range rows {
			ids = append(ids, row.UserID)
		}
		var users []model.User
		if err := model.DB.Unscoped().Where("id IN ?", ids).Find(&users).Error; err == nil {
			byID := make(map[int]model.User, len(users))
			for _, user := range users {
				byID[user.Id] = user
			}
			for i := range rows {
				if user, found := byID[rows[i].UserID]; found {
					rows[i].DisplayName = user.DisplayName
					rows[i].Email = user.Email
					rows[i].Balance = user.Quota
				}
			}
		}
	} else {
		rows = []userUsageRow{}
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

type modelUsageRow struct {
	ModelName    string `json:"model_name"`
	RequestCount int64  `json:"request_count"`
	Quota        int64  `json:"quota"`
	TokenUsed    int64  `json:"token_used"`
}

func getUserModelUsage(c *gin.Context) {
	userID, err := strconv.Atoi(c.Param("id"))
	if err != nil || userID <= 0 {
		usageError(c, "Invalid user id")
		return
	}
	start, end, ok := parseUsageRange(c)
	if !ok {
		return
	}
	var rows []modelUsageRow
	err = model.DB.Table("quota_data").
		Select("model_name, SUM(count) AS request_count, SUM(quota) AS quota, SUM(token_used) AS token_used").
		Where("user_id = ? AND created_at >= ? AND created_at <= ?", userID, start, end).
		Group("model_name").
		Order("SUM(quota) DESC").
		Order("model_name ASC").
		Scan(&rows).Error
	if err != nil {
		usageError(c, "Failed to load usage")
		return
	}
	if rows == nil {
		rows = []modelUsageRow{}
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": rows})
}
