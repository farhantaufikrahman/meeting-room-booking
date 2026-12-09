package middleware

import (
	"net/http"
	"strings"

	"github.com/farhantaufikrahman/meeting-room-booking/backend/helpers"
	"github.com/gin-gonic/gin"
	"github.com/redis/go-redis/v9"
)

const (
	ContextUserID = "user_id"
	ContextRole   = "role"
	ContextToken  = "token"
	ContextExpiry = "token_expiry"
)

func RequireAuth(secret string, rdb *redis.Client) gin.HandlerFunc {
	return func(c *gin.Context) {
		token, ok := strings.CutPrefix(c.GetHeader("Authorization"), "Bearer ")
		if !ok {
			helpers.Unauthorized(c)
			return
		}

		claims, err := helpers.ParseToken(secret, token)
		if err != nil || helpers.IsTokenRevoked(c.Request.Context(), rdb, token) {
			helpers.Unauthorized(c)
			return
		}

		c.Set(ContextUserID, claims.UserID)
		c.Set(ContextRole, claims.Role)
		c.Set(ContextToken, token)
		c.Set(ContextExpiry, claims.ExpiresAt.Time)
		c.Next()
	}
}

func RequireRole(role string) gin.HandlerFunc {
	return func(c *gin.Context) {
		if c.GetString(ContextRole) != role {
			helpers.Error(c, http.StatusForbidden, "You do not have permission to perform this action.", nil)
			return
		}
		c.Next()
	}
}
