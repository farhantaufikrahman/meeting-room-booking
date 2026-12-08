package helpers

import (
	"errors"
	"net/http"
	"reflect"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/gin-gonic/gin/binding"
	"github.com/go-playground/validator/v10"
)

func SetupValidator() {
	v, ok := binding.Validator.Engine().(*validator.Validate)
	if !ok {
		return
	}
	v.RegisterTagNameFunc(func(f reflect.StructField) string {
		name := f.Tag.Get("json")
		if name == "" {
			name = f.Tag.Get("form")
		}
		return strings.Split(name, ",")[0]
	})
}

func ValidationError(c *gin.Context, err error) {
	var fieldErrors validator.ValidationErrors
	if !errors.As(err, &fieldErrors) {
		Error(c, http.StatusBadRequest, "invalid request format", nil)
		return
	}

	details := make(map[string]string, len(fieldErrors))
	for _, fe := range fieldErrors {
		switch fe.Tag() {
		case "required":
			details[fe.Field()] = "is required"
		case "email":
			details[fe.Field()] = "must be a valid email"
		default:
			details[fe.Field()] = strings.TrimSpace("must satisfy: " + fe.Tag() + " " + fe.Param())
		}
	}
	Error(c, http.StatusBadRequest, "validation failed", details)
}
