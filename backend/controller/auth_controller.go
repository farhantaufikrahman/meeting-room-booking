package controller

import (
	"errors"
	"net/http"
	"strings"
	"time"

	"github.com/farhantaufikrahman/meeting-room-booking/backend/helpers"
	"github.com/farhantaufikrahman/meeting-room-booking/backend/middleware"
	"github.com/farhantaufikrahman/meeting-room-booking/backend/model"
	"github.com/gin-gonic/gin"
	"github.com/redis/go-redis/v9"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

const (
	loginAttemptLimit  = 5
	loginAttemptWindow = time.Minute
)

type AuthController struct {
	db        *gorm.DB
	rdb       *redis.Client
	jwtSecret string
	dummyHash []byte
}

func NewAuthController(db *gorm.DB, rdb *redis.Client, jwtSecret string) *AuthController {
	// Dipakai saat email tidak ditemukan, agar waktu respons login tetap sama.
	dummyHash, _ := bcrypt.GenerateFromPassword([]byte("dummy-password"), bcrypt.DefaultCost)
	return &AuthController{db: db, rdb: rdb, jwtSecret: jwtSecret, dummyHash: dummyHash}
}

type registerRequest struct {
	Name     string `json:"name" binding:"required,cleantext,max=100"`
	Email    string `json:"email" binding:"required,email"`
	Password string `json:"password" binding:"required,min=8,max=72"`
}

type loginRequest struct {
	Email    string `json:"email" binding:"required,email"`
	Password string `json:"password" binding:"required"`
}

type userResponse struct {
	ID    uint   `json:"id"`
	Name  string `json:"name"`
	Email string `json:"email"`
	Role  string `json:"role"`
}

func toUserResponse(u model.User) userResponse {
	return userResponse{ID: u.ID, Name: u.Name, Email: u.Email, Role: u.Role}
}

func (ctl *AuthController) Register(c *gin.Context) {
	var req registerRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.ValidationError(c, err)
		return
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if errors.Is(err, bcrypt.ErrPasswordTooLong) {
		helpers.Error(c, http.StatusBadRequest, "Some fields are invalid.", gin.H{"password": "This password is too long."})
		return
	}
	if err != nil {
		helpers.InternalError(c, "register: hash password", err)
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
		helpers.Error(c, http.StatusConflict, "An account with this email already exists.", nil)
		return
	}
	if err != nil {
		helpers.InternalError(c, "register: create user", err)
		return
	}

	helpers.Success(c, http.StatusCreated, "Account created successfully.", toUserResponse(user))
}

func (ctl *AuthController) Login(c *gin.Context) {
	var req loginRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		helpers.ValidationError(c, err)
		return
	}

	email := strings.ToLower(req.Email)
	key := "rate:login-account:" + c.ClientIP() + ":" + email
	if !helpers.Allow(c.Request.Context(), ctl.rdb, key, loginAttemptLimit, loginAttemptWindow) {
		helpers.TooManyRequests(c, loginAttemptWindow)
		return
	}

	var user model.User
	err := ctl.db.WithContext(c.Request.Context()).Where("email = ?", email).First(&user).Error
	if err != nil && !errors.Is(err, gorm.ErrRecordNotFound) {
		helpers.InternalError(c, "login: find user", err)
		return
	}

	found := err == nil
	hash := ctl.dummyHash
	if found {
		hash = []byte(user.PasswordHash)
	}

	passwordErr := bcrypt.CompareHashAndPassword(hash, []byte(req.Password))
	if !found || passwordErr != nil {
		helpers.Error(c, http.StatusUnauthorized, "Invalid email or password.", nil)
		return
	}

	token, err := helpers.GenerateToken(ctl.jwtSecret, user.ID, user.Role)
	if err != nil {
		helpers.InternalError(c, "login: generate token", err)
		return
	}

	helpers.Success(c, http.StatusOK, "Login successful.", gin.H{"token": token, "user": toUserResponse(user)})
}

func (ctl *AuthController) Me(c *gin.Context) {
	var user model.User
	err := ctl.db.WithContext(c.Request.Context()).
		Where("id = ?", c.GetUint(middleware.ContextUserID)).
		First(&user).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		helpers.Unauthorized(c)
		return
	}
	if err != nil {
		helpers.InternalError(c, "me: find user", err)
		return
	}

	helpers.Success(c, http.StatusOK, "Profile retrieved successfully.", toUserResponse(user))
}

func (ctl *AuthController) Logout(c *gin.Context) {
	token := c.GetString(middleware.ContextToken)
	expiresAt := c.GetTime(middleware.ContextExpiry)
	if err := helpers.RevokeToken(c.Request.Context(), ctl.rdb, token, expiresAt); err != nil {
		helpers.InternalError(c, "logout: revoke token", err)
		return
	}
	helpers.Success(c, http.StatusOK, "Logged out successfully.", nil)
}
