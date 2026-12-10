package projectrouter

import (
	"net/http"
	"strconv"
	"strings"

	"github.com/QuantumNous/new-api/middleware"
	"github.com/QuantumNous/new-api/model"
	"github.com/gin-gonic/gin"
)

// Announcement is a message admins publish to all signed-in users.
// Project-router tables use the "pr_" prefix so they never clash with upstream tables.
type Announcement struct {
	ID        int    `json:"id" gorm:"primaryKey"`
	Title     string `json:"title" gorm:"size:255;not null"`
	Body      string `json:"body" gorm:"type:text"`
	CreatedAt int64  `json:"created_at" gorm:"autoCreateTime"`
}

func (Announcement) TableName() string { return "pr_announcements" }

func registerAnnouncementRoutes(g *gin.RouterGroup) {
	g.GET("/announcements", middleware.UserAuth(), listAnnouncements)
	g.POST("/announcements", middleware.AdminAuth(), createAnnouncement)
	g.DELETE("/announcements/:id", middleware.AdminAuth(), deleteAnnouncement)
}

func listAnnouncements(c *gin.Context) {
	var items []Announcement
	if err := model.DB.Order("id desc").Limit(50).Find(&items).Error; err != nil {
		c.JSON(http.StatusOK, gin.H{"success": false, "message": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": items})
}

func createAnnouncement(c *gin.Context) {
	var in struct {
		Title string `json:"title"`
		Body  string `json:"body"`
	}
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusOK, gin.H{"success": false, "message": "invalid request body"})
		return
	}
	title := strings.TrimSpace(in.Title)
	if title == "" || len(title) > 255 {
		c.JSON(http.StatusOK, gin.H{"success": false, "message": "title is required and must be at most 255 characters"})
		return
	}
	item := Announcement{Title: title, Body: in.Body}
	if err := model.DB.Create(&item).Error; err != nil {
		c.JSON(http.StatusOK, gin.H{"success": false, "message": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": item})
}

func deleteAnnouncement(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil || id <= 0 {
		c.JSON(http.StatusOK, gin.H{"success": false, "message": "invalid id"})
		return
	}
	if err := model.DB.Delete(&Announcement{}, id).Error; err != nil {
		c.JSON(http.StatusOK, gin.H{"success": false, "message": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true})
}
