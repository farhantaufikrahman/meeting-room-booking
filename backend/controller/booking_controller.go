package controller

import (
	"errors"
	"math"
	"net/http"
	"slices"
	"time"

	"github.com/farhantaufikrahman/meeting-room-booking/backend/helpers"
	"github.com/farhantaufikrahman/meeting-room-booking/backend/middleware"
	"github.com/farhantaufikrahman/meeting-room-booking/backend/model"
	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgconn"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

const (
	maxBookingDuration   = 8 * time.Hour
	defaultPageSize      = 20
	pgExclusionViolation = "23P01"
)

var (
	errRoomNotFound         = errors.New("room not found")
	errBookingNotEditable   = errors.New("booking not editable")
	errBookingNotCancelable = errors.New("booking not cancelable")
)

type BookingController struct {
	db *gorm.DB
}

func NewBookingController(db *gorm.DB) *BookingController {
	return &BookingController{db: db}
}

type bookingRequest struct {
	RoomID  uint      `json:"room_id" binding:"required"`
	Title   string    `json:"title" binding:"required,cleantext,max=150"`
	StartAt time.Time `json:"start_at" binding:"required,gt"`
	EndAt   time.Time `json:"end_at" binding:"required,gtfield=StartAt"`
}

type pageQuery struct {
	Page  int `form:"page" binding:"omitempty,min=1,max=10000"`
	Limit int `form:"limit" binding:"omitempty,min=1,max=100"`
}

type bookingResponse struct {
	ID          uint       `json:"id"`
	RoomID      uint       `json:"room_id"`
	RoomName    string     `json:"room_name"`
	BookedBy    string     `json:"booked_by"`
	SeriesID    *string    `json:"series_id"`
	Title       string     `json:"title"`
	StartAt     time.Time  `json:"start_at"`
	EndAt       time.Time  `json:"end_at"`
	Status      string     `json:"status"`
	CheckedInAt *time.Time `json:"checked_in_at"`
}

func toBookingResponse(b model.Booking) bookingResponse {
	return bookingResponse{
		ID:          b.ID,
		RoomID:      b.RoomID,
		RoomName:    b.Room.Name,
		BookedBy:    b.User.Name,
		SeriesID:    b.SeriesID,
		Title:       b.Title,
		StartAt:     b.StartAt,
		EndAt:       b.EndAt,
		Status:      b.Status,
		CheckedInAt: b.CheckedInAt,
	}
}

func ownedBy(c *gin.Context) func(*gorm.DB) *gorm.DB {
	return func(db *gorm.DB) *gorm.DB {
		if c.GetString(middleware.ContextRole) == model.RoleAdmin {
			return db
		}
		return db.Where("user_id = ?", c.GetUint(middleware.ContextUserID))
	}
}

func lockActiveRoom(tx *gorm.DB, roomID uint) error {
	if uint64(roomID) > math.MaxInt64 {
		return errRoomNotFound
	}
	var room model.Room
	err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
		Where("id = ? AND is_active = ?", roomID, true).
		First(&room).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return errRoomNotFound
	}
	return err
}

func lockBooking(tx *gorm.DB, c *gin.Context, id uint) (model.Booking, error) {
	var booking model.Booking
	err := tx.Scopes(ownedBy(c)).
		Clauses(clause.Locking{Strength: "UPDATE"}).
		Where("id = ?", id).
		First(&booking).Error
	return booking, err
}

func isDoubleBooking(err error) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.Code == pgExclusionViolation
}

func bookingError(c *gin.Context, operation string, err error) {
	switch {
	case errors.Is(err, gorm.ErrRecordNotFound):
		helpers.Error(c, http.StatusNotFound, "Booking not found.", nil)
	case errors.Is(err, errRoomNotFound):
		helpers.Error(c, http.StatusNotFound, msgRoomNotFound, nil)
	case isDoubleBooking(err):
		helpers.Error(c, http.StatusConflict, "This room is already booked for the selected time.", nil)
	case errors.Is(err, errBookingNotEditable):
		helpers.Error(c, http.StatusConflict, "Only upcoming bookings can be modified.", nil)
	case errors.Is(err, errBookingNotCancelable):
		helpers.Error(c, http.StatusConflict, "This booking can no longer be cancelled.", nil)
	default:
		helpers.InternalError(c, operation, err)
	}
}

func checkDuration(c *gin.Context, start, end time.Time) bool {
	if end.Sub(start) > maxBookingDuration {
		helpers.Error(c, http.StatusBadRequest, "Some fields are invalid.", gin.H{"end_at": "A booking cannot exceed 8 hours."})
		return false
	}
	return true
}

func bindBooking(c *gin.Context) (bookingRequest, bool) {
	var req bookingRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.ValidationError(c, err)
		return req, false
	}
	return req, checkDuration(c, req.StartAt, req.EndAt)
}

func (ctl *BookingController) respond(c *gin.Context, status int, message string, id uint) {
	var booking model.Booking
	err := ctl.db.WithContext(c.Request.Context()).
		Scopes(ownedBy(c)).
		Preload("Room").Preload("User").
		Where("id = ?", id).
		First(&booking).Error
	if err != nil {
		bookingError(c, "find booking", err)
		return
	}
	helpers.Success(c, status, message, toBookingResponse(booking))
}

func (ctl *BookingController) Create(c *gin.Context) {
	req, ok := bindBooking(c)
	if !ok {
		return
	}

	booking := model.Booking{
		RoomID:  req.RoomID,
		UserID:  c.GetUint(middleware.ContextUserID),
		Title:   req.Title,
		StartAt: req.StartAt,
		EndAt:   req.EndAt,
		Status:  model.BookingConfirmed,
	}

	err := ctl.db.WithContext(c.Request.Context()).Transaction(func(tx *gorm.DB) error {
		if err := lockActiveRoom(tx, req.RoomID); err != nil {
			return err
		}
		if err := tx.Create(&booking).Error; err != nil {
			return err
		}
		return helpers.Notify(tx, booking, model.NotificationBookingCreated)
	})
	if err != nil {
		bookingError(c, "create booking", err)
		return
	}

	ctl.respond(c, http.StatusCreated, "Booking created successfully.", booking.ID)
}

func (ctl *BookingController) Update(c *gin.Context) {
	id, ok := helpers.ParamID(c, "id")
	if !ok {
		return
	}
	req, ok := bindBooking(c)
	if !ok {
		return
	}

	err := ctl.db.WithContext(c.Request.Context()).Transaction(func(tx *gorm.DB) error {
		booking, err := lockBooking(tx, c, id)
		if err != nil {
			return err
		}
		if booking.Status != model.BookingConfirmed || !booking.StartAt.After(time.Now()) {
			return errBookingNotEditable
		}
		if err := lockActiveRoom(tx, req.RoomID); err != nil {
			return err
		}

		changes := map[string]any{
			"room_id":  req.RoomID,
			"title":    req.Title,
			"start_at": req.StartAt,
			"end_at":   req.EndAt,
		}
		if !req.StartAt.Equal(booking.StartAt) {
			changes["reminder_sent_at"] = nil // jadwal berubah, reminder perlu dikirim lagi
		}
		if err := tx.Model(&model.Booking{}).Where("id = ?", id).Updates(changes).Error; err != nil {
			return err
		}
		booking.Title = req.Title
		booking.StartAt = req.StartAt
		return helpers.Notify(tx, booking, model.NotificationBookingUpdated)
	})
	if err != nil {
		bookingError(c, "update booking", err)
		return
	}

	ctl.respond(c, http.StatusOK, "Booking updated successfully.", id)
}

func cancelChanges(b model.Booking, now time.Time) (map[string]any, string, error) {
	switch {
	case !slices.Contains(model.ActiveBookingStatuses, b.Status), !b.EndAt.After(now):
		return nil, "", errBookingNotCancelable
	case b.Status == model.BookingCheckedIn && b.StartAt.Before(now):

		return map[string]any{"end_at": now}, model.NotificationBookingEnded, nil
	default:
		return map[string]any{"status": model.BookingCancelled}, model.NotificationBookingCancelled, nil
	}
}

func (ctl *BookingController) Cancel(c *gin.Context) {
	id, ok := helpers.ParamID(c, "id")
	if !ok {
		return
	}

	message := "Booking cancelled successfully."
	err := ctl.db.WithContext(c.Request.Context()).Transaction(func(tx *gorm.DB) error {
		booking, err := lockBooking(tx, c, id)
		if err != nil {
			return err
		}
		changes, notificationType, err := cancelChanges(booking, time.Now())
		if err != nil {
			return err
		}
		if err := tx.Model(&model.Booking{}).Where("id = ?", id).Updates(changes).Error; err != nil {
			return err
		}
		if notificationType == model.NotificationBookingEnded {
			message = "Booking ended successfully."
		}
		return helpers.Notify(tx, booking, notificationType)
	})
	if err != nil {
		bookingError(c, "cancel booking", err)
		return
	}

	ctl.respond(c, http.StatusOK, message, id)
}

func (ctl *BookingController) Detail(c *gin.Context) {
	id, ok := helpers.ParamID(c, "id")
	if !ok {
		return
	}
	ctl.respond(c, http.StatusOK, "Booking retrieved successfully.", id)
}

func (ctl *BookingController) List(c *gin.Context) {
	ctl.list(c, "start_at, id", "status IN ? AND end_at > ?")
}

func (ctl *BookingController) History(c *gin.Context) {
	ctl.list(c, "start_at DESC, id DESC", "(status NOT IN ? OR end_at <= ?)")
}

func (ctl *BookingController) list(c *gin.Context, order, condition string) {
	q := pageQuery{Page: 1, Limit: defaultPageSize}
	if err := c.ShouldBindQuery(&q); err != nil {
		helpers.ValidationError(c, err)
		return
	}
	if q.Page == 0 {
		q.Page = 1
	}
	if q.Limit == 0 {
		q.Limit = defaultPageSize
	}

	var bookings []model.Booking
	err := ctl.db.WithContext(c.Request.Context()).
		Scopes(ownedBy(c)).
		Preload("Room").Preload("User").
		Where(condition, model.ActiveBookingStatuses, time.Now()).
		Order(order).
		Limit(q.Limit).
		Offset((q.Page - 1) * q.Limit).
		Find(&bookings).Error
	if err != nil {
		helpers.InternalError(c, "list bookings", err)
		return
	}

	result := make([]bookingResponse, 0, len(bookings))
	for _, b := range bookings {
		result = append(result, toBookingResponse(b))
	}
	helpers.Success(c, http.StatusOK, "Bookings retrieved successfully.", result)
}
