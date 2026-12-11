// Package projectrouter holds all project-router features that are not part of upstream new-api.
//
// Keep every custom backend feature inside this package. Upstream code only calls Init,
// so pulling new upstream releases does not conflict with the code here.
package projectrouter

import (
	"strings"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/middleware"
	"github.com/QuantumNous/new-api/model"
	"github.com/gin-gonic/gin"
)

// Init is the single entry point called from upstream code (router/main.go).
func Init(r *gin.Engine) {
	razorpay = loadRazorpayConfig()
	if common.IsMasterNode {
		if err := migrate(); err != nil {
			common.FatalLog(common.LogText("projectrouter migration failed: %s", err.Error()))
		}
		applyBrandDefaults()
	}
	registerRoutes(r)
}

// migrate creates or updates only project-router tables. Never alter upstream tables here.
func migrate() error {
	return model.DB.AutoMigrate(&Announcement{})
}

// Credex brand defaults. They only replace upstream's untouched defaults, so a
// name, logo or navigation set later in System Settings is never overwritten.
const (
	brandSystemName = "Credex"
	brandLogo       = "/pr/credex-logo.svg"
)

// brandHeaderNav is upstream's default top navigation with the Docs link off.
var brandHeaderNav = map[string]any{
	"home":     true,
	"console":  true,
	"pricing":  map[string]any{"enabled": true, "requireAuth": false},
	"rankings": map[string]any{"enabled": true, "requireAuth": false},
	"docs":     false,
	"about":    true,
}

func applyBrandDefaults() {
	defaults := map[string]string{}
	if common.SystemName == "" || common.SystemName == "New API" {
		defaults["SystemName"] = brandSystemName
	}
	if common.Logo == "" {
		defaults["Logo"] = brandLogo
	}
	common.OptionMapRWMutex.RLock()
	headerNav := strings.TrimSpace(common.OptionMap["HeaderNavModules"])
	common.OptionMapRWMutex.RUnlock()
	if headerNav == "" {
		if raw, err := common.Marshal(brandHeaderNav); err == nil {
			defaults["HeaderNavModules"] = string(raw)
		}
	}
	for key, value := range defaults {
		if err := model.UpdateOption(key, value); err != nil {
			common.SysError(common.LogText("projectrouter: failed to set default %s: %s", key, err.Error()))
		}
	}
}

func registerRoutes(r *gin.Engine) {
	// Same base middleware upstream applies to its /api group.
	g := r.Group("/api/pr",
		middleware.AccessTokenAudit(),
		middleware.BodyStorageCleanup(),
		middleware.GlobalAPIRateLimit(),
	)
	g.GET("/ping", func(c *gin.Context) {
		c.JSON(200, gin.H{"success": true, "message": "pong"})
	})
	registerAnnouncementRoutes(g)
	registerRazorpayRoutes(g)
	registerUsageRoutes(g)
}
