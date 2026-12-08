package main

import (
	"context"
	"log"

	"github.com/farhantaufikrahman/meeting-room-booking/backend/config"
	"github.com/farhantaufikrahman/meeting-room-booking/backend/database"
	"github.com/farhantaufikrahman/meeting-room-booking/backend/job"
	"github.com/farhantaufikrahman/meeting-room-booking/backend/router"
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
	job.Start(context.Background(), db)
	log.Fatal(router.New(cfg, db, rdb).Run(":" + cfg.Port))
}
