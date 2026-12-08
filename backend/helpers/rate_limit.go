package helpers

import (
	"context"
	"log"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/redis/go-redis/v9"
)

// Allow menambah hitungan dan melaporkan apakah masih dalam batas.
func Allow(ctx context.Context, rdb *redis.Client, key string, limit int64, window time.Duration) bool {
	pipe := rdb.TxPipeline()
	count := pipe.Incr(ctx, key)
	pipe.ExpireNX(ctx, key, window)

	if _, err := pipe.Exec(ctx); err != nil {
		// Redis mati tidak boleh membuat semua orang gagal login.
		log.Printf("rate limit: %v", err)
		return true
	}
	return count.Val() <= limit
}

func TooManyRequests(c *gin.Context, window time.Duration) {
	c.Header("Retry-After", strconv.Itoa(int(window.Seconds())))
	Error(c, http.StatusTooManyRequests, "Too many attempts. Please try again later.", nil)
}
