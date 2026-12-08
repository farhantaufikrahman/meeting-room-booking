package job

import (
	"context"
	"fmt"
	"os"
	"testing"
	"time"

	"github.com/farhantaufikrahman/meeting-room-booking/backend/database"
	"github.com/farhantaufikrahman/meeting-room-booking/backend/model"
)

func TestSendReminders_OnlyOnce(t *testing.T) {
	dsn := os.Getenv("TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("TEST_DATABASE_URL is not set")
	}

	db, err := database.NewPostgres(dsn)
	if err != nil {
		t.Fatal(err)
	}
	if err := database.Migrate(db); err != nil {
		t.Fatal(err)
	}

	now := time.Now()
	suffix := now.UnixNano()
	user := model.User{Name: "Test", Email: fmt.Sprintf("test-%d@example.com", suffix), PasswordHash: "x", Role: model.RoleUser}
	if err := db.Create(&user).Error; err != nil {
		t.Fatal(err)
	}
	room := model.Room{Name: fmt.Sprintf("Test Room %d", suffix), Location: "Test", Capacity: 4, IsActive: true}
	if err := db.Create(&room).Error; err != nil {
		t.Fatal(err)
	}

	for _, startIn := range []time.Duration{10 * time.Minute, 2 * time.Hour} {
		booking := model.Booking{
			RoomID: room.ID, UserID: user.ID, Title: "Reminder", Status: model.BookingConfirmed,
			StartAt: now.Add(startIn), EndAt: now.Add(startIn + time.Hour),
		}
		if err := db.Create(&booking).Error; err != nil {
			t.Fatal(err)
		}
	}

	for range 2 {
		if err := SendReminders(context.Background(), db, now); err != nil {
			t.Fatal(err)
		}
	}

	var count int64
	err = db.Model(&model.Notification{}).
		Where("user_id = ? AND type = ?", user.ID, model.NotificationBookingReminder).
		Count(&count).Error
	if err != nil {
		t.Fatal(err)
	}
	if count != 1 {
		t.Errorf("got %d reminders, want 1", count)
	}
}
