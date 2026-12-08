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

func TestReleaseUnused(t *testing.T) {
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
	user := model.User{Name: "Test", Email: fmt.Sprintf("test-%d@example.com", now.UnixNano()), PasswordHash: "x", Role: model.RoleUser}
	if err := db.Create(&user).Error; err != nil {
		t.Fatal(err)
	}

	tests := []struct {
		name         string
		startedSince time.Duration
		status       string
		wantStatus   string
	}{
		{"no check-in after 20 minutes", 20 * time.Minute, model.BookingConfirmed, model.BookingReleased},
		{"still within 15 minutes", 10 * time.Minute, model.BookingConfirmed, model.BookingConfirmed},
		{"already checked in", 20 * time.Minute, model.BookingCheckedIn, model.BookingCheckedIn},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			room := model.Room{Name: fmt.Sprintf("Test Room %d", time.Now().UnixNano()), Location: "Test", Capacity: 4, IsActive: true}
			if err := db.Create(&room).Error; err != nil {
				t.Fatal(err)
			}
			booking := model.Booking{
				RoomID: room.ID, UserID: user.ID, Title: "Release", Status: tt.status,
				StartAt: now.Add(-tt.startedSince), EndAt: now.Add(time.Hour),
			}
			if err := db.Create(&booking).Error; err != nil {
				t.Fatal(err)
			}

			if err := ReleaseUnused(context.Background(), db, now); err != nil {
				t.Fatal(err)
			}

			var got model.Booking
			if err := db.Where("id = ?", booking.ID).First(&got).Error; err != nil {
				t.Fatal(err)
			}
			if got.Status != tt.wantStatus {
				t.Errorf("got status %q, want %q", got.Status, tt.wantStatus)
			}
		})
	}
}
