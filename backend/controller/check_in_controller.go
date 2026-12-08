package controller

import (
	"errors"
	"net/http"
	"time"

	"github.com/farhantaufikrahman/meeting-room-booking/backend/helpers"
	"github.com/farhantaufikrahman/meeting-room-booking/backend/model"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

var (
	errAlreadyCheckedIn = errors.New("already checked in")
	errCheckInTooEarly  = errors.New("check-in too early")
	errCheckInClosed    = errors.New("check-in closed")
)

func validateCheckIn(b model.Booking, now time.Time) error {
	switch {
	case b.Status == model.BookingCheckedIn:
		return errAlreadyCheckedIn
	case b.Status != model.BookingConfirmed:
		return errCheckInClosed
	case now.Before(b.StartAt.Add(-model.CheckInWindow)):
		return errCheckInTooEarly
	case !now.Before(b.CheckInDeadline()):
		return errCheckInClosed
	default:
		return nil
	}
}

func (ctl *BookingController) CheckIn(c *gin.Context) {
	id, ok := helpers.ParamID(c, "id")
	if !ok {
		return
	}

	now := time.Now()
	err := ctl.db.WithContext(c.Request.Context()).Transaction(func(tx *gorm.DB) error {
		booking, err := lockBooking(tx, c, id)
		if err != nil {
			return err
		}
		if err := validateCheckIn(booking, now); err != nil {
			return err
		}
		return tx.Model(&model.Booking{}).Where("id = ?", id).Updates(map[string]any{
			"status":        model.BookingCheckedIn,
			"checked_in_at": now,
		}).Error
	})

	switch {
	case errors.Is(err, errAlreadyCheckedIn):
		helpers.Error(c, http.StatusConflict, "This booking has already been checked in.", nil)
	case errors.Is(err, errCheckInTooEarly):
		helpers.Error(c, http.StatusConflict, "Check-in opens 15 minutes before the booking starts.", nil)
	case errors.Is(err, errCheckInClosed):
		helpers.Error(c, http.StatusConflict, "Check-in is no longer available for this booking.", nil)
	case err != nil:
		bookingError(c, "check in booking", err)
	default:
		ctl.respond(c, http.StatusOK, "Check-in successful.", id)
	}
}
