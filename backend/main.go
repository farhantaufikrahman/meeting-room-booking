package main

import (
	"context"
	"log"
	"net/http"

	"github.com/farhantaufikrahman/meeting-room-booking/backend/config"
	"github.com/farhantaufikrahman/meeting-room-booking/backend/database"
	"github.com/gin-gonic/gin"
)

func main() {
	cfg, err := config.Load()
	if err != nil {
		log.Fatal(err)
	}

	db, err := database.NewPostgres(cfg.DatabaseURL)
	if err != nil {
		log.Fatal(err)
	}

	if err := database.Migrate(db); err != nil {
		log.Fatal(err)
	}

	if cfg.SeedData {
		if err := database.Seed(db); err != nil {
			log.Fatal(err)
		}
	}

	rdb, err := database.NewRedis(context.Background(), cfg.RedisAddr)
	if err != nil {
		log.Fatal(err)
	}

	r := gin.Default()

	r.GET("/health", func(c *gin.Context) {
		ctx := c.Request.Context()

		if err := db.WithContext(ctx).Exec("SELECT 1").Error; err != nil {
			c.JSON(http.StatusServiceUnavailable, gin.H{"success": false, "message": "postgres unavailable"})
			return
		}
		if err := rdb.Ping(ctx).Err(); err != nil {
			c.JSON(http.StatusServiceUnavailable, gin.H{"success": false, "message": "redis unavailable"})
			return
		}
		c.JSON(http.StatusOK, gin.H{"success": true, "message": "ok"})
	})

	log.Fatal(r.Run(":" + cfg.Port))
}
