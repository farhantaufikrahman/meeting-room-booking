package middleware

import (
	"context"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"
	"time"

	"github.com/farhantaufikrahman/meeting-room-booking/backend/helpers"
	"github.com/farhantaufikrahman/meeting-room-booking/backend/model"
	"github.com/gin-gonic/gin"
	"github.com/redis/go-redis/v9"
)

func TestRevokedTokenIsRejected(t *testing.T) {
	addr := os.Getenv("TEST_REDIS_ADDR")
	if addr == "" {
		t.Skip("TEST_REDIS_ADDR is not set")
	}
	gin.SetMode(gin.TestMode)
	const secret = "test-secret"

	rdb := redis.NewClient(&redis.Options{Addr: addr})
	if err := rdb.Ping(context.Background()).Err(); err != nil {
		t.Fatal(err)
	}

	token, err := helpers.GenerateToken(secret, 1, model.RoleUser)
	if err != nil {
		t.Fatal(err)
	}

	r := gin.New()
	r.GET("/me", RequireAuth(secret, rdb), func(c *gin.Context) { c.Status(http.StatusOK) })
	call := func() int {
		req := httptest.NewRequest(http.MethodGet, "/me", nil)
		req.Header.Set("Authorization", "Bearer "+token)
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		return w.Code
	}

	if got := call(); got != http.StatusOK {
		t.Fatalf("before logout: got %d, want 200", got)
	}
	if err := helpers.RevokeToken(context.Background(), rdb, token, time.Now().Add(time.Minute)); err != nil {
		t.Fatal(err)
	}
	if got := call(); got != http.StatusUnauthorized {
		t.Fatalf("after logout: got %d, want 401", got)
	}
}
