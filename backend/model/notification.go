package model

import "time"

const (
	NotificationBookingCreated   = "booking_created"
	NotificationBookingUpdated   = "booking_updated"
	NotificationBookingCancelled = "booking_cancelled"
	NotificationBookingReminder  = "booking_reminder"
	NotificationSeriesCreated    = "series_created"
	NotificationSeriesCancelled  = "series_cancelled"
	NotificationBookingReleased  = "booking_released"
	NotificationBookingEnded     = "booking_ended"
)

type Notification struct {
	ID        uint
	UserID    uint
	BookingID uint
	Type      string
	Message   string
	ReadAt    *time.Time
	CreatedAt time.Time
}
