package router

import (
	"net/http"
	"time"

	"github.com/farhantaufikrahman/meeting-room-booking/backend/config"
	"github.com/farhantaufikrahman/meeting-room-booking/backend/controller"
	"github.com/farhantaufikrahman/meeting-room-booking/backend/helpers"
	"github.com/farhantaufikrahman/meeting-room-booking/backend/middleware"
	"github.com/gin-gonic/gin"
	"github.com/redis/go-redis/v9"
	"gorm.io/gorm"
)

func New(cfg config.Config, db *gorm.DB, rdb *redis.Client) *gin.Engine {
	helpers.SetupValidator()

	r := gin.New()
	r.Use(gin.Logger(), gin.CustomRecovery(func(c *gin.Context, _ any) {
		helpers.Error(c, http.StatusInternalServerError, "internal server error", nil)
	}))
	_ = r.SetTrustedProxies(nil)

	r.NoRoute(func(c *gin.Context) {
		helpers.Error(c, http.StatusNotFound, "route not found", nil)
	})

	r.GET("/health", func(c *gin.Context) {
		ctx := c.Request.Context()
		if err := db.WithContext(ctx).Exec("SELECT 1").Error; err != nil {
			helpers.Error(c, http.StatusServiceUnavailable, "postgres unavailable", nil)
			return
		}
		if err := rdb.Ping(ctx).Err(); err != nil {
			helpers.Error(c, http.StatusServiceUnavailable, "redis unavailable", nil)
			return
		}
		helpers.Success(c, http.StatusOK, "ok", nil)
	})

	auth := controller.NewAuthController(db, cfg.JWTSecret)

	api := r.Group("/api/v1")
	api.POST("/auth/register", middleware.RateLimit(rdb, "register", 5, time.Minute), auth.Register)
	api.POST("/auth/login", middleware.RateLimit(rdb, "login", 5, time.Minute), auth.Login)

	protected := api.Group("", middleware.RequireAuth(cfg.JWTSecret))
	protected.GET("/auth/me", auth.Me)

	return r
}
