package middleware

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/farhantaufikrahman/meeting-room-booking/backend/helpers"
	"github.com/farhantaufikrahman/meeting-room-booking/backend/model"
	"github.com/gin-gonic/gin"
)

func TestAdminRoute(t *testing.T) {
	gin.SetMode(gin.TestMode)
	const secret = "test-secret"

	newToken := func(secret, role string) string {
		token, err := helpers.GenerateToken(secret, 1, role)
		if err != nil {
			t.Fatal(err)
		}
		return token
	}

	r := gin.New()
	r.GET("/admin", RequireAuth(secret, nil), RequireRole(model.RoleAdmin), func(c *gin.Context) {
		c.Status(http.StatusOK)
	})

	tests := []struct {
		name   string
		header string
		want   int
	}{
		{"no token", "", http.StatusUnauthorized},
		{"forged token", "Bearer " + newToken("wrong-secret", model.RoleAdmin), http.StatusUnauthorized},
		{"regular user", "Bearer " + newToken(secret, model.RoleUser), http.StatusForbidden},
		{"admin", "Bearer " + newToken(secret, model.RoleAdmin), http.StatusOK},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodGet, "/admin", nil)
			req.Header.Set("Authorization", tt.header)
			w := httptest.NewRecorder()

			r.ServeHTTP(w, req)

			if w.Code != tt.want {
				t.Errorf("got status %d, want %d", w.Code, tt.want)
			}
		})
	}
}
