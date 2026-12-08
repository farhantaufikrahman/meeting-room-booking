package model

import "time"

const (
	BookingConfirmed = "confirmed"
	BookingCheckedIn = "checked_in"
	BookingCancelled = "cancelled"
	BookingReleased  = "released"
)

var ActiveBookingStatuses = []string{BookingConfirmed, BookingCheckedIn}

type Booking struct {
	ID             uint
	RoomID         uint
	UserID         uint
	SeriesID       *string
	Title          string
	StartAt        time.Time
	EndAt          time.Time
	Status         string
	CheckedInAt    *time.Time
	ReminderSentAt *time.Time
	CreatedAt      time.Time
	UpdatedAt      time.Time
	Room           Room
	User           User
}

const CheckInWindow = 15 * time.Minute

func (b Booking) CheckInDeadline() time.Time {
	deadline := b.StartAt.Add(CheckInWindow)
	if b.EndAt.Before(deadline) {
		return b.EndAt
	}
	return deadline
}
