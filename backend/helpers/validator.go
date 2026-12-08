package helpers

import (
	"errors"
	"net/http"
	"reflect"
	"strconv"
	"strings"
	"unicode"

	"github.com/gin-gonic/gin"
	"github.com/gin-gonic/gin/binding"
	"github.com/go-playground/validator/v10"
)

func SetupValidator() {
	v, ok := binding.Validator.Engine().(*validator.Validate)
	if !ok {
		return
	}
	if err := v.RegisterValidation("cleantext", isCleanText); err != nil {
		panic(err)
	}
	v.RegisterTagNameFunc(func(f reflect.StructField) string {
		name := f.Tag.Get("json")
		if name == "" {
			name = f.Tag.Get("form")
		}
		return strings.Split(name, ",")[0]
	})
}

// isCleanText menolak teks yang hanya berisi spasi atau mengandung karakter kontrol.
func isCleanText(fl validator.FieldLevel) bool {
	text := fl.Field().String()
	return strings.TrimSpace(text) != "" && !strings.ContainsFunc(text, unicode.IsControl)
}

func ValidationError(c *gin.Context, err error) {
	var tooLarge *http.MaxBytesError
	if errors.As(err, &tooLarge) {
		Error(c, http.StatusRequestEntityTooLarge, "The request body is too large.", nil)
		return
	}

	var fieldErrors validator.ValidationErrors
	if !errors.As(err, &fieldErrors) {
		Error(c, http.StatusBadRequest, "The request is malformed or contains invalid values.", nil)
		return
	}

	details := make(map[string]string, len(fieldErrors))
	for _, fe := range fieldErrors {
		details[fe.Field()] = fieldMessage(fe)
	}
	Error(c, http.StatusBadRequest, "Some fields are invalid.", details)
}

func fieldMessage(fe validator.FieldError) string {
	unit := ""
	if fe.Kind() == reflect.String {
		unit = " characters"
	}

	switch fe.Tag() {
	case "required":
		return "This field is required."
	case "email":
		return "Must be a valid email address."
	case "min":
		return "Must be at least " + fe.Param() + unit + "."
	case "max":
		return "Must be at most " + fe.Param() + unit + "."
	case "gt":
		return "Must be in the future."
	case "gtfield":
		return "Must be later than the start time."
	case "cleantext":
		return "Must contain valid text."
	case "oneof":
		return "Must be one of: " + strings.ReplaceAll(fe.Param(), " ", ", ") + "."
	default:
		return "This value is invalid."
	}
}

func ParamID(c *gin.Context, name string) (uint, bool) {
	id, err := strconv.ParseUint(c.Param(name), 10, 63)
	if err != nil || id == 0 {
		Error(c, http.StatusBadRequest, "The provided ID is invalid.", nil)
		return 0, false
	}
	return uint(id), true
}
