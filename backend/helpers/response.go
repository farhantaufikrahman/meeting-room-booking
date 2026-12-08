package helpers

import (
	"log"
	"net/http"

	"github.com/gin-gonic/gin"
)

func Success(c *gin.Context, status int, message string, data any) {
	c.JSON(status, gin.H{"success": true, "message": message, "data": data})
}

func Error(c *gin.Context, status int, message string, details any) {
	c.AbortWithStatusJSON(status, gin.H{"success": false, "message": message, "errors": details})
}

// InternalError mencatat penyebab di log server tanpa membocorkannya ke client.
func InternalError(c *gin.Context, operation string, err error) {
	log.Printf("%s: %v", operation, err)
	Error(c, http.StatusInternalServerError, "An unexpected error occurred. Please try again later.", nil)
}

func Unauthorized(c *gin.Context) {
	c.Header("WWW-Authenticate", "Bearer")
	Error(c, http.StatusUnauthorized, "Authentication is required or your session has expired.", nil)
}
