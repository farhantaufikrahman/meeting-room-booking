package job

import (
	"context"
	"time"

	"github.com/farhantaufikrahman/meeting-room-booking/backend/helpers"
	"github.com/farhantaufikrahman/meeting-room-booking/backend/model"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

func ReleaseUnused(ctx context.Context, db *gorm.DB, now time.Time) error {
	return db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var bookings []model.Booking
		err := tx.Clauses(clause.Locking{Strength: "UPDATE", Options: "SKIP LOCKED"}).
			Where("status = ?", model.BookingConfirmed).
			Where("(start_at <= ? OR end_at <= ?)", now.Add(-model.CheckInWindow), now).
			Order("start_at").
			Limit(batchSize).
			Find(&bookings).Error
		if err != nil {
			return err
		}

		for _, b := range bookings {
			if err := tx.Model(&model.Booking{}).Where("id = ?", b.ID).Update("status", model.BookingReleased).Error; err != nil {
				return err
			}
			if err := helpers.Notify(tx, b, model.NotificationBookingReleased); err != nil {
				return err
			}
		}
		return nil
	})
}
