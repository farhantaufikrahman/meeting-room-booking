package job

import (
	"context"
	"log"
	"time"

	"gorm.io/gorm"
)

const interval = time.Minute

func Start(ctx context.Context, db *gorm.DB) {
	go func() {
		ticker := time.NewTicker(interval)
		defer ticker.Stop()

		for {
			runAll(ctx, db)

			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
			}
		}
	}()
}

func runAll(ctx context.Context, db *gorm.DB) {
	now := time.Now()
	if err := SendReminders(ctx, db, now); err != nil {
		log.Printf("send reminders: %v", err)
	}
	if err := ReleaseUnused(ctx, db, now); err != nil {
		log.Printf("release unused bookings: %v", err)
	}
}
