package controller

import (
	"net/http"
	"time"

	"github.com/farhantaufikrahman/meeting-room-booking/backend/helpers"
	"github.com/farhantaufikrahman/meeting-room-booking/backend/middleware"
	"github.com/farhantaufikrahman/meeting-room-booking/backend/model"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

const frequencyWeekly = "weekly"

type recurringBookingRequest struct {
	RoomID    uint      `json:"room_id" binding:"required"`
	Title     string    `json:"title" binding:"required,cleantext,max=150"`
	StartAt   time.Time `json:"start_at" binding:"required,gt"`
	EndAt     time.Time `json:"end_at" binding:"required,gtfield=StartAt"`
	Frequency string    `json:"frequency" binding:"required,oneof=daily weekly"`
	Count     int       `json:"count" binding:"required,min=2,max=30"`
}

func buildSeries(req recurringBookingRequest, userID uint, seriesID string) []model.Booking {
	intervalDays := 1
	if req.Frequency == frequencyWeekly {
		intervalDays = 7
	}

	bookings := make([]model.Booking, 0, req.Count)
	for i := range req.Count {
		days := i * intervalDays
		bookings = append(bookings, model.Booking{
			RoomID:   req.RoomID,
			UserID:   userID,
			SeriesID: &seriesID,
			Title:    req.Title,
			StartAt:  req.StartAt.AddDate(0, 0, days),
			EndAt:    req.EndAt.AddDate(0, 0, days),
			Status:   model.BookingConfirmed,
		})
	}
	return bookings
}

func (ctl *BookingController) CreateRecurring(c *gin.Context) {
	var req recurringBookingRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.ValidationError(c, err)
		return
	}
	if !checkDuration(c, req.StartAt, req.EndAt) {
		return
	}

	db := ctl.db.WithContext(c.Request.Context())
	seriesID := uuid.NewString()
	bookings := buildSeries(req, c.GetUint(middleware.ContextUserID), seriesID)

	err := db.Transaction(func(tx *gorm.DB) error {
		if err := lockActiveRoom(tx, req.RoomID); err != nil {
			return err
		}
		if err := tx.Create(&bookings).Error; err != nil {
			return err
		}
		return helpers.Notify(tx, bookings[0], model.NotificationSeriesCreated)
	})
	if isDoubleBooking(err) {
		helpers.Error(c, http.StatusConflict, "One or more dates in this series are already booked. No bookings were created.", nil)
		return
	}
	if err != nil {
		bookingError(c, "create recurring bookings", err)
		return
	}

	var saved []model.Booking
	err = db.Preload("Room").Preload("User").
		Where("series_id = ?", seriesID).
		Order("start_at").
		Find(&saved).Error
	if err != nil {
		helpers.InternalError(c, "find recurring bookings", err)
		return
	}

	result := make([]bookingResponse, 0, len(saved))
	for _, b := range saved {
		result = append(result, toBookingResponse(b))
	}
	helpers.Success(c, http.StatusCreated, "Recurring bookings created successfully.", gin.H{
		"series_id": seriesID,
		"bookings":  result,
	})
}

func (ctl *BookingController) CancelRecurring(c *gin.Context) {
	seriesID, err := uuid.Parse(c.Param("series_id"))
	if err != nil {
		helpers.Error(c, http.StatusBadRequest, "The provided ID is invalid.", nil)
		return
	}

	var bookings []model.Booking
	err = ctl.db.WithContext(c.Request.Context()).Transaction(func(tx *gorm.DB) error {
		if err := tx.Scopes(ownedBy(c)).
			Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("series_id = ? AND status = ? AND start_at > ?", seriesID.String(), model.BookingConfirmed, time.Now()).
			Order("start_at").
			Find(&bookings).Error; err != nil {
			return err
		}
		if len(bookings) == 0 {
			return nil
		}

		ids := make([]uint, 0, len(bookings))
		for _, b := range bookings {
			ids = append(ids, b.ID)
		}
		if err := tx.Model(&model.Booking{}).Where("id IN ?", ids).Update("status", model.BookingCancelled).Error; err != nil {
			return err
		}
		return helpers.Notify(tx, bookings[0], model.NotificationSeriesCancelled)
	})
	if err != nil {
		helpers.InternalError(c, "cancel recurring bookings", err)
		return
	}
	if len(bookings) == 0 {
		helpers.Error(c, http.StatusNotFound, "No upcoming bookings were found in this series.", nil)
		return
	}

	helpers.Success(c, http.StatusOK, "Upcoming bookings in this series were cancelled successfully.", gin.H{
		"cancelled_count": len(bookings),
	})
}
