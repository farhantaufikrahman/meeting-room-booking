package middleware

import (
	"time"

	"github.com/farhantaufikrahman/meeting-room-booking/backend/helpers"
	"github.com/gin-gonic/gin"
	"github.com/redis/go-redis/v9"
)

// RateLimit membatasi jumlah request per IP.
func RateLimit(rdb *redis.Client, name string, limit int64, window time.Duration) gin.HandlerFunc {
	return func(c *gin.Context) {
		key := "rate:" + name + ":" + c.ClientIP()
		if !helpers.Allow(c.Request.Context(), rdb, key, limit, window) {
			helpers.TooManyRequests(c, window)
			return
		}
		c.Next()
	}
}
