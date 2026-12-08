package controller

import (
	"errors"
	"net/http"
	"time"

	"github.com/farhantaufikrahman/meeting-room-booking/backend/helpers"
	"github.com/farhantaufikrahman/meeting-room-booking/backend/model"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

const (
	msgRoomNotFound  = "Room not found."
	msgRoomNameTaken = "A room with this name already exists."
)

var errRoomHasBookings = errors.New("room has upcoming bookings")

type RoomController struct {
	db *gorm.DB
}

func NewRoomController(db *gorm.DB) *RoomController {
	return &RoomController{db: db}
}

type roomRequest struct {
	Name     string `json:"name" binding:"required,cleantext,max=100"`
	Location string `json:"location" binding:"required,cleantext,max=100"`
	Capacity int    `json:"capacity" binding:"required,min=1,max=1000"`
}

type availableRoomsQuery struct {
	StartAt  time.Time `form:"start_at" binding:"required,gt"`
	EndAt    time.Time `form:"end_at" binding:"required,gtfield=StartAt"`
	Capacity int       `form:"capacity" binding:"omitempty,min=1"`
}

type roomResponse struct {
	ID       uint   `json:"id"`
	Name     string `json:"name"`
	Location string `json:"location"`
	Capacity int    `json:"capacity"`
}

func toRoomResponse(r model.Room) roomResponse {
	return roomResponse{ID: r.ID, Name: r.Name, Location: r.Location, Capacity: r.Capacity}
}

func toRoomResponses(rooms []model.Room) []roomResponse {
	result := make([]roomResponse, 0, len(rooms))
	for _, r := range rooms {
		result = append(result, toRoomResponse(r))
	}
	return result
}

func (ctl *RoomController) List(c *gin.Context) {
	ctl.list(c, true)
}

func (ctl *RoomController) ListInactive(c *gin.Context) {
	ctl.list(c, false)
}

func (ctl *RoomController) list(c *gin.Context, active bool) {
	var rooms []model.Room
	err := ctl.db.WithContext(c.Request.Context()).
		Where("is_active = ?", active).
		Order("name").
		Find(&rooms).Error
	if err != nil {
		helpers.InternalError(c, "list rooms", err)
		return
	}
	helpers.Success(c, http.StatusOK, "Rooms retrieved successfully.", toRoomResponses(rooms))
}

func (ctl *RoomController) Activate(c *gin.Context) {
	id, ok := helpers.ParamID(c, "id")
	if !ok {
		return
	}

	result := ctl.db.WithContext(c.Request.Context()).
		Model(&model.Room{}).
		Where("id = ? AND is_active = ?", id, false).
		Update("is_active", true)
	if result.Error != nil {
		helpers.InternalError(c, "activate room", result.Error)
		return
	}
	if result.RowsAffected == 0 {
		helpers.Error(c, http.StatusNotFound, "Inactive room not found.", nil)
		return
	}
	helpers.Success(c, http.StatusOK, "Room activated successfully.", nil)
}

func (ctl *RoomController) Available(c *gin.Context) {
	var q availableRoomsQuery
	if err := c.ShouldBindQuery(&q); err != nil {
		helpers.ValidationError(c, err)
		return
	}

	var rooms []model.Room
	err := ctl.db.WithContext(c.Request.Context()).
		Where("is_active = ? AND capacity >= ?", true, q.Capacity).
		Where(`NOT EXISTS (
			SELECT 1 FROM bookings b
			WHERE b.room_id = rooms.id AND b.status IN ? AND b.start_at < ? AND b.end_at > ?
		)`, model.ActiveBookingStatuses, q.EndAt, q.StartAt).
		Order("capacity, name").
		Find(&rooms).Error
	if err != nil {
		helpers.InternalError(c, "search available rooms", err)
		return
	}
	helpers.Success(c, http.StatusOK, "Available rooms retrieved successfully.", toRoomResponses(rooms))
}

func (ctl *RoomController) Detail(c *gin.Context) {
	id, ok := helpers.ParamID(c, "id")
	if !ok {
		return
	}

	var room model.Room
	err := ctl.db.WithContext(c.Request.Context()).
		Where("id = ? AND is_active = ?", id, true).
		First(&room).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		helpers.Error(c, http.StatusNotFound, msgRoomNotFound, nil)
		return
	}
	if err != nil {
		helpers.InternalError(c, "find room", err)
		return
	}
	helpers.Success(c, http.StatusOK, "Room retrieved successfully.", toRoomResponse(room))
}

func (ctl *RoomController) Create(c *gin.Context) {
	var req roomRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.ValidationError(c, err)
		return
	}

	room := model.Room{Name: req.Name, Location: req.Location, Capacity: req.Capacity, IsActive: true}
	err := ctl.db.WithContext(c.Request.Context()).Create(&room).Error
	if errors.Is(err, gorm.ErrDuplicatedKey) {
		helpers.Error(c, http.StatusConflict, msgRoomNameTaken, nil)
		return
	}
	if err != nil {
		helpers.InternalError(c, "create room", err)
		return
	}
	helpers.Success(c, http.StatusCreated, "Room created successfully.", toRoomResponse(room))
}

func (ctl *RoomController) Update(c *gin.Context) {
	id, ok := helpers.ParamID(c, "id")
	if !ok {
		return
	}

	var req roomRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.ValidationError(c, err)
		return
	}

	result := ctl.db.WithContext(c.Request.Context()).
		Model(&model.Room{}).
		Where("id = ? AND is_active = ?", id, true).
		Updates(map[string]any{"name": req.Name, "location": req.Location, "capacity": req.Capacity})
	if errors.Is(result.Error, gorm.ErrDuplicatedKey) {
		helpers.Error(c, http.StatusConflict, msgRoomNameTaken, nil)
		return
	}
	if result.Error != nil {
		helpers.InternalError(c, "update room", result.Error)
		return
	}
	if result.RowsAffected == 0 {
		helpers.Error(c, http.StatusNotFound, msgRoomNotFound, nil)
		return
	}

	helpers.Success(c, http.StatusOK, "Room updated successfully.", roomResponse{
		ID: id, Name: req.Name, Location: req.Location, Capacity: req.Capacity,
	})
}

func (ctl *RoomController) Deactivate(c *gin.Context) {
	id, ok := helpers.ParamID(c, "id")
	if !ok {
		return
	}

	err := ctl.db.WithContext(c.Request.Context()).Transaction(func(tx *gorm.DB) error {
		var room model.Room
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("id = ? AND is_active = ?", id, true).
			First(&room).Error; err != nil {
			return err
		}

		var count int64
		if err := tx.Model(&model.Booking{}).
			Where("room_id = ? AND status IN ? AND end_at > ?", id, model.ActiveBookingStatuses, time.Now()).
			Count(&count).Error; err != nil {
			return err
		}
		if count > 0 {
			return errRoomHasBookings
		}

		return tx.Model(&room).Update("is_active", false).Error
	})

	switch {
	case errors.Is(err, gorm.ErrRecordNotFound):
		helpers.Error(c, http.StatusNotFound, msgRoomNotFound, nil)
	case errors.Is(err, errRoomHasBookings):
		helpers.Error(c, http.StatusConflict, "This room has upcoming bookings and cannot be deactivated.", nil)
	case err != nil:
		helpers.InternalError(c, "deactivate room", err)
	default:
		helpers.Success(c, http.StatusOK, "Room deactivated successfully.", nil)
	}
}
