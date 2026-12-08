package job

import (
	"context"
	"time"

	"github.com/farhantaufikrahman/meeting-room-booking/backend/helpers"
	"github.com/farhantaufikrahman/meeting-room-booking/backend/model"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

const (
	reminderBefore = 15 * time.Minute
	batchSize      = 100
)

func SendReminders(ctx context.Context, db *gorm.DB, now time.Time) error {
	return db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var bookings []model.Booking
		err := tx.Clauses(clause.Locking{Strength: "UPDATE", Options: "SKIP LOCKED"}).
			Where("status = ? AND reminder_sent_at IS NULL", model.BookingConfirmed).
			Where("start_at > ? AND start_at <= ?", now, now.Add(reminderBefore)).
			Order("start_at").
			Limit(batchSize).
			Find(&bookings).Error
		if err != nil {
			return err
		}

		for _, b := range bookings {
			if err := helpers.Notify(tx, b, model.NotificationBookingReminder); err != nil {
				return err
			}
			if err := tx.Model(&model.Booking{}).Where("id = ?", b.ID).Update("reminder_sent_at", now).Error; err != nil {
				return err
			}
		}
		return nil
	})
}
