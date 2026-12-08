package controller

import (
	"net/http"
	"time"

	"github.com/farhantaufikrahman/meeting-room-booking/backend/helpers"
	"github.com/farhantaufikrahman/meeting-room-booking/backend/middleware"
	"github.com/farhantaufikrahman/meeting-room-booking/backend/model"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type NotificationController struct {
	db *gorm.DB
}

func NewNotificationController(db *gorm.DB) *NotificationController {
	return &NotificationController{db: db}
}

type notificationQuery struct {
	Unread bool `form:"unread"`
	Page   int  `form:"page,default=1" binding:"min=1,max=10000"`
	Limit  int  `form:"limit,default=20" binding:"min=1,max=100"`
}

type notificationResponse struct {
	ID        uint      `json:"id"`
	BookingID uint      `json:"booking_id"`
	Type      string    `json:"type"`
	Message   string    `json:"message"`
	IsRead    bool      `json:"is_read"`
	CreatedAt time.Time `json:"created_at"`
}

func (ctl *NotificationController) List(c *gin.Context) {
	var q notificationQuery
	if err := c.ShouldBindQuery(&q); err != nil {
		helpers.ValidationError(c, err)
		return
	}

	query := ctl.db.WithContext(c.Request.Context()).
		Where("user_id = ?", c.GetUint(middleware.ContextUserID))
	if q.Unread {
		query = query.Where("read_at IS NULL")
	}

	var notifications []model.Notification
	err := query.
		Order("created_at DESC, id DESC").
		Limit(q.Limit).
		Offset((q.Page - 1) * q.Limit).
		Find(&notifications).Error
	if err != nil {
		helpers.InternalError(c, "list notifications", err)
		return
	}

	result := make([]notificationResponse, 0, len(notifications))
	for _, n := range notifications {
		result = append(result, notificationResponse{
			ID:        n.ID,
			BookingID: n.BookingID,
			Type:      n.Type,
			Message:   n.Message,
			IsRead:    n.ReadAt != nil,
			CreatedAt: n.CreatedAt,
		})
	}
	helpers.Success(c, http.StatusOK, "Notifications retrieved successfully.", result)
}

func (ctl *NotificationController) MarkAsRead(c *gin.Context) {
	id, ok := helpers.ParamID(c, "id")
	if !ok {
		return
	}

	result := ctl.db.WithContext(c.Request.Context()).
		Model(&model.Notification{}).
		Where("id = ? AND user_id = ?", id, c.GetUint(middleware.ContextUserID)).
		Update("read_at", gorm.Expr("COALESCE(read_at, now())"))
	if result.Error != nil {
		helpers.InternalError(c, "mark notification as read", result.Error)
		return
	}
	if result.RowsAffected == 0 {
		helpers.Error(c, http.StatusNotFound, "Notification not found.", nil)
		return
	}
	helpers.Success(c, http.StatusOK, "Notification marked as read.", nil)
}
