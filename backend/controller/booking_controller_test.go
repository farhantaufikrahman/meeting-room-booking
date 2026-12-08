package controller

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/farhantaufikrahman/meeting-room-booking/backend/database"
	"github.com/farhantaufikrahman/meeting-room-booking/backend/middleware"
	"github.com/farhantaufikrahman/meeting-room-booking/backend/model"
	"github.com/gin-gonic/gin"
)

func TestCreateBooking_ConcurrentRequests(t *testing.T) {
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

	suffix := time.Now().UnixNano()
	user := model.User{Name: "Test", Email: fmt.Sprintf("test-%d@example.com", suffix), PasswordHash: "x", Role: model.RoleUser}
	if err := db.Create(&user).Error; err != nil {
		t.Fatal(err)
	}
	room := model.Room{Name: fmt.Sprintf("Test Room %d", suffix), Location: "Test", Capacity: 4, IsActive: true}
	if err := db.Create(&room).Error; err != nil {
		t.Fatal(err)
	}

	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.Use(func(c *gin.Context) {
		c.Set(middleware.ContextUserID, user.ID)
		c.Set(middleware.ContextRole, user.Role)
	})
	r.POST("/bookings", NewBookingController(db).Create)

	start := time.Now().Add(24 * time.Hour)
	body := fmt.Sprintf(`{"room_id":%d,"title":"Race","start_at":%q,"end_at":%q}`,
		room.ID, start.Format(time.RFC3339), start.Add(time.Hour).Format(time.RFC3339))

	const attempts = 20
	codes := make([]int, attempts)
	var wg sync.WaitGroup
	for i := range attempts {
		wg.Add(1)
		go func() {
			defer wg.Done()
			w := httptest.NewRecorder()
			r.ServeHTTP(w, httptest.NewRequest(http.MethodPost, "/bookings", strings.NewReader(body)))
			codes[i] = w.Code
		}()
	}
	wg.Wait()

	count := map[int]int{}
	for _, code := range codes {
		count[code]++
	}
	if count[http.StatusCreated] != 1 || count[http.StatusConflict] != attempts-1 {
		t.Errorf("got %v, want 1x201 and %dx409", count, attempts-1)
	}
}
