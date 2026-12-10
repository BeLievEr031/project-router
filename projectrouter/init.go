// Package projectrouter holds all project-router features that are not part of upstream new-api.
//
// Keep every custom backend feature inside this package. Upstream code only calls Init,
// so pulling new upstream releases does not conflict with the code here.
package projectrouter

import (
	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/gin-gonic/gin"
)

// Init is the single entry point called from upstream code (router/main.go).
func Init(r *gin.Engine) {
	if common.IsMasterNode {
		if err := migrate(); err != nil {
			common.FatalLog(common.LogText("projectrouter migration failed: %s", err.Error()))
		}
	}
	registerRoutes(r)
}

// migrate creates or updates only project-router tables. Never alter upstream tables here.
func migrate() error {
	return model.DB.AutoMigrate(&Announcement{})
}

func registerRoutes(r *gin.Engine) {
	g := r.Group("/api/pr")
	g.GET("/ping", func(c *gin.Context) {
		c.JSON(200, gin.H{"success": true, "message": "pong"})
	})
	registerAnnouncementRoutes(g)
}
