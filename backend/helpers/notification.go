package helpers

import (
	"fmt"
	"time"

	"github.com/farhantaufikrahman/meeting-room-booking/backend/model"
	"gorm.io/gorm"
)

var officeTimezone = time.FixedZone("WIB", 7*60*60)

func Notify(tx *gorm.DB, booking model.Booking, notificationType string) error {
	return tx.Create(&model.Notification{
		UserID:    booking.UserID,
		BookingID: booking.ID,
		Type:      notificationType,
		Message:   notificationMessage(booking, notificationType),
	}).Error
}

func notificationMessage(b model.Booking, notificationType string) string {
	when := b.StartAt.In(officeTimezone).Format("2 Jan 2006, 15:04 MST")

	switch notificationType {
	case model.NotificationBookingCreated:
		return fmt.Sprintf("Your booking \"%s\" on %s is confirmed.", b.Title, when)
	case model.NotificationBookingUpdated:
		return fmt.Sprintf("Your booking \"%s\" has been updated. It now starts on %s.", b.Title, when)
	case model.NotificationBookingCancelled:
		return fmt.Sprintf("Your booking \"%s\" on %s has been cancelled.", b.Title, when)
	case model.NotificationBookingReminder:
		return fmt.Sprintf("Reminder: \"%s\" starts on %s. Please check in within 15 minutes of the start time to keep the room.", b.Title, when)
	case model.NotificationBookingReleased:
		return fmt.Sprintf("Your booking \"%s\" on %s was released because no one checked in.", b.Title, when)
	case model.NotificationBookingEnded:
		return fmt.Sprintf("Your booking \"%s\" on %s has ended early.", b.Title, when)
	case model.NotificationSeriesCreated:
		return fmt.Sprintf("Your recurring booking \"%s\" is confirmed, starting on %s.", b.Title, when)
	case model.NotificationSeriesCancelled:
		return fmt.Sprintf("All upcoming bookings in your recurring series \"%s\" have been cancelled.", b.Title)
	default:
		return fmt.Sprintf("There is an update to your booking \"%s\".", b.Title)
	}
}
