package middleware

import (
	"log"
	"net/http"
	"strconv"
	"time"

	"github.com/farhantaufikrahman/meeting-room-booking/backend/helpers"
	"github.com/gin-gonic/gin"
	"github.com/redis/go-redis/v9"
)

func RateLimit(rdb *redis.Client, name string, limit int64, window time.Duration) gin.HandlerFunc {
	return func(c *gin.Context) {
		ctx := c.Request.Context()
		key := "rate:" + name + ":" + c.ClientIP()

		pipe := rdb.TxPipeline()
		count := pipe.Incr(ctx, key)
		pipe.ExpireNX(ctx, key, window)

		if _, err := pipe.Exec(ctx); err != nil {
			log.Printf("rate limit %s: %v", name, err)
			c.Next()
			return
		}

		if count.Val() > limit {
			c.Header("Retry-After", strconv.Itoa(int(window.Seconds())))
			helpers.Error(c, http.StatusTooManyRequests, "Too many attempts. Please try again later.", nil)
			return
		}
		c.Next()
	}
}
