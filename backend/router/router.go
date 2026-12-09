package router

import (
	"fmt"
	"log"
	"net/http"
	"time"

	"github.com/farhantaufikrahman/meeting-room-booking/backend/config"
	"github.com/farhantaufikrahman/meeting-room-booking/backend/controller"
	"github.com/farhantaufikrahman/meeting-room-booking/backend/helpers"
	"github.com/farhantaufikrahman/meeting-room-booking/backend/middleware"
	"github.com/farhantaufikrahman/meeting-room-booking/backend/model"
	"github.com/gin-gonic/gin"
	"github.com/redis/go-redis/v9"
	"gorm.io/gorm"
)

func New(cfg config.Config, db *gorm.DB, rdb *redis.Client) *gin.Engine {
	helpers.SetupValidator()

	r := gin.New()
	r.Use(
		gin.Logger(),
		middleware.Security(),
		gin.CustomRecovery(func(c *gin.Context, recovered any) {
			helpers.InternalError(c, "panic", fmt.Errorf("%v", recovered))
		}),
	)
	// Header X-Forwarded-For hanya dipercaya dari proxy terdaftar, agar IP tidak bisa dipalsukan.
	if err := r.SetTrustedProxies(cfg.TrustedProxies); err != nil {
		log.Fatalf("set trusted proxies: %v", err)
	}

	r.NoRoute(func(c *gin.Context) {
		helpers.Error(c, http.StatusNotFound, "The requested resource was not found.", nil)
	})

	r.GET("/health", func(c *gin.Context) {
		ctx := c.Request.Context()
		err := db.WithContext(ctx).Exec("SELECT 1").Error
		if err == nil {
			err = rdb.Ping(ctx).Err()
		}
		if err != nil {
			log.Printf("health check: %v", err)
			helpers.Error(c, http.StatusServiceUnavailable, "Service is temporarily unavailable.", nil)
			return
		}
		helpers.Success(c, http.StatusOK, "Service is healthy.", nil)
	})

	auth := controller.NewAuthController(db, rdb, cfg.JWTSecret)
	rooms := controller.NewRoomController(db)
	bookings := controller.NewBookingController(db)
	notifications := controller.NewNotificationController(db)

	api := r.Group("/api/v1")
	api.POST("/auth/register", middleware.RateLimit(rdb, "register", 20, time.Minute), auth.Register)
	api.POST("/auth/login", middleware.RateLimit(rdb, "login", 30, time.Minute), auth.Login)
	protected := api.Group("", middleware.RequireAuth(cfg.JWTSecret, rdb))
	protected.GET("/auth/me", auth.Me)
	protected.POST("/auth/logout", auth.Logout)
	protected.GET("/rooms", rooms.List)
	protected.GET("/rooms/available", rooms.Available)
	protected.GET("/rooms/:id", rooms.Detail)
	protected.POST("/bookings", bookings.Create)
	protected.GET("/bookings", bookings.List)
	protected.GET("/bookings/history", bookings.History)
	protected.GET("/bookings/:id", bookings.Detail)
	protected.PUT("/bookings/:id", bookings.Update)
	protected.POST("/bookings/:id/cancel", bookings.Cancel)
	protected.POST("/bookings/:id/check-in", bookings.CheckIn)
	protected.POST("/recurring-bookings", bookings.CreateRecurring)
	protected.POST("/recurring-bookings/:series_id/cancel", bookings.CancelRecurring)
	protected.GET("/notifications", notifications.List)
	protected.POST("/notifications/:id/read", notifications.MarkAsRead)
	admin := protected.Group("", middleware.RequireRole(model.RoleAdmin))
	admin.POST("/rooms", rooms.Create)
	admin.PUT("/rooms/:id", rooms.Update)
	admin.DELETE("/rooms/:id", rooms.Deactivate)
	admin.GET("/rooms/inactive", rooms.ListInactive)
	admin.POST("/rooms/:id/activate", rooms.Activate)

	return r
}
