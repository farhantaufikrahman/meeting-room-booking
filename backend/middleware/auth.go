package middleware

import (
	"net/http"
	"strings"

	"github.com/farhantaufikrahman/meeting-room-booking/backend/helpers"
	"github.com/gin-gonic/gin"
)

const (
	ContextUserID = "user_id"
	ContextRole   = "role"
)

func RequireAuth(secret string) gin.HandlerFunc {
	return func(c *gin.Context) {
		token, ok := strings.CutPrefix(c.GetHeader("Authorization"), "Bearer ")
		if !ok {
			helpers.Error(c, http.StatusUnauthorized, "missing bearer token", nil)
			return
		}

		claims, err := helpers.ParseToken(secret, token)
		if err != nil {
			helpers.Error(c, http.StatusUnauthorized, "invalid or expired token", nil)
			return
		}

		c.Set(ContextUserID, claims.UserID)
		c.Set(ContextRole, claims.Role)
		c.Next()
	}
}

func RequireRole(role string) gin.HandlerFunc {
	return func(c *gin.Context) {
		if c.GetString(ContextRole) != role {
			helpers.Error(c, http.StatusForbidden, "you do not have access to this resource", nil)
			return
		}
		c.Next()
	}
}
