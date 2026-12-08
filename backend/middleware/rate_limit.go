package middleware

import (
	"log"
	"net/http"
	"time"

	"github.com/farhantaufikrahman/meeting-room-booking/backend/helpers"
	"github.com/gin-gonic/gin"
	"github.com/redis/go-redis/v9"
)

func LoginRateLimit(rdb *redis.Client, limit int64, window time.Duration) gin.HandlerFunc {
	return func(c *gin.Context) {
		ctx := c.Request.Context()
		key := "rate:login:" + c.ClientIP()

		pipe := rdb.TxPipeline()
		count := pipe.Incr(ctx, key)
		pipe.ExpireNX(ctx, key, window)

		if _, err := pipe.Exec(ctx); err != nil {
			// Redis mati tidak boleh membuat semua orang gagal login.
			log.Printf("login rate limit: %v", err)
			c.Next()
			return
		}

		if count.Val() > limit {
			helpers.Error(c, http.StatusTooManyRequests, "too many login attempts, try again later", nil)
			return
		}
		c.Next()
	}
}
