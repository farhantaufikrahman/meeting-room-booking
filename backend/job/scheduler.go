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
			if err := SendReminders(ctx, db, time.Now()); err != nil {
				log.Printf("send reminders: %v", err)
			}

			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
			}
		}
	}()
}
