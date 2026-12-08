package controller

import (
	"errors"
	"log"
	"net/http"
	"strings"

	"github.com/farhantaufikrahman/meeting-room-booking/backend/helpers"
	"github.com/farhantaufikrahman/meeting-room-booking/backend/middleware"
	"github.com/farhantaufikrahman/meeting-room-booking/backend/model"
	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

type AuthController struct {
	db        *gorm.DB
	jwtSecret string
}

func NewAuthController(db *gorm.DB, jwtSecret string) *AuthController {
	return &AuthController{db: db, jwtSecret: jwtSecret}
}

type loginRequest struct {
	Email    string `json:"email" binding:"required,email"`
	Password string `json:"password" binding:"required"`
}

func (ctl *AuthController) Login(c *gin.Context) {
	var req loginRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.ValidationError(c, err)
		return
	}

	var user model.User
	err := ctl.db.WithContext(c.Request.Context()).Where("email = ?", strings.ToLower(req.Email)).First(&user).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		helpers.Error(c, http.StatusUnauthorized, "invalid email or password", nil)
		return
	}
	if err != nil {
		log.Printf("login: find user: %v", err)
		helpers.Error(c, http.StatusInternalServerError, "internal server error", nil)
		return
	}

	if err := bcrypt.CompareHashAndPassword([]byte(user.PasswordHash), []byte(req.Password)); err != nil {
		helpers.Error(c, http.StatusUnauthorized, "invalid email or password", nil)
		return
	}

	token, err := helpers.GenerateToken(ctl.jwtSecret, user.ID, user.Role)
	if err != nil {
		log.Printf("login: generate token: %v", err)
		helpers.Error(c, http.StatusInternalServerError, "internal server error", nil)
		return
	}

	helpers.Success(c, http.StatusOK, "login success", gin.H{"token": token, "user": user})
}

func (ctl *AuthController) Me(c *gin.Context) {
	var user model.User
	err := ctl.db.WithContext(c.Request.Context()).First(&user, c.GetUint(middleware.ContextUserID)).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		helpers.Error(c, http.StatusUnauthorized, "user no longer exists", nil)
		return
	}
	if err != nil {
		log.Printf("me: find user: %v", err)
		helpers.Error(c, http.StatusInternalServerError, "internal server error", nil)
		return
	}

	helpers.Success(c, http.StatusOK, "ok", user)
}

type registerRequest struct {
	Name     string `json:"name" binding:"required,max=100"`
	Email    string `json:"email" binding:"required,email"`
	Password string `json:"password" binding:"required,min=8,max=72"`
}

func (ctl *AuthController) Register(c *gin.Context) {
	var req registerRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.ValidationError(c, err)
		return
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if errors.Is(err, bcrypt.ErrPasswordTooLong) {
		helpers.Error(c, http.StatusBadRequest, "validation failed", gin.H{"password": "is too long"})
		return
	}
	if err != nil {
		log.Printf("register: hash password: %v", err)
		helpers.Error(c, http.StatusInternalServerError, "internal server error", nil)
		return
	}

	user := model.User{
		Name:         req.Name,
		Email:        strings.ToLower(req.Email),
		PasswordHash: string(hash),
		Role:         model.RoleUser,
	}

	err = ctl.db.WithContext(c.Request.Context()).Create(&user).Error
	if errors.Is(err, gorm.ErrDuplicatedKey) {
		helpers.Error(c, http.StatusConflict, "email already registered", nil)
		return
	}
	if err != nil {
		log.Printf("register: create user: %v", err)
		helpers.Error(c, http.StatusInternalServerError, "internal server error", nil)
		return
	}

	helpers.Success(c, http.StatusCreated, "register success", user)
}
