package database

import (
	"fmt"

	"github.com/farhantaufikrahman/meeting-room-booking/backend/model"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

func Seed(db *gorm.DB) error {
	var count int64
	if err := db.Model(&model.User{}).Count(&count).Error; err != nil {
		return fmt.Errorf("count users: %w", err)
	}
	if count > 0 {
		return nil
	}

	hash, err := bcrypt.GenerateFromPassword([]byte("password123"), bcrypt.DefaultCost)
	if err != nil {
		return fmt.Errorf("hash password: %w", err)
	}

	users := []model.User{
		{Name: "Admin", Email: "admin@mail.com", PasswordHash: string(hash), Role: model.RoleAdmin},
		{Name: "Farhan", Email: "farhan@mail.com", PasswordHash: string(hash), Role: model.RoleUser},
		{Name: "Rahman", Email: "rahman@mail.com", PasswordHash: string(hash), Role: model.RoleUser},
	}
	rooms := []model.Room{
		{Name: "Jupiter", Location: "Lantai 1", Capacity: 100, IsActive: true},
		{Name: "Saturn", Location: "Lantai 1", Capacity: 90, IsActive: true},
		{Name: "Uranus", Location: "Lantai 2", Capacity: 70, IsActive: true},
		{Name: "Neptune", Location: "Lantai 2", Capacity: 60, IsActive: true},
		{Name: "Earth", Location: "Lantai 3", Capacity: 45, IsActive: true},
		{Name: "Venus", Location: "Lantai 3", Capacity: 40, IsActive: true},
		{Name: "Mars", Location: "Lantai 3", Capacity: 30, IsActive: true},
		{Name: "Mercury", Location: "Lantai 3", Capacity: 25, IsActive: true},
		{Name: "Pluto", Location: "Lantai 4", Capacity: 20, IsActive: true},
		{Name: "Eris", Location: "Lantai 4", Capacity: 15, IsActive: true},
		{Name: "Haumea", Location: "Lantai 4", Capacity: 10, IsActive: true},
		{Name: "Ceres", Location: "Lantai 4", Capacity: 5, IsActive: true},
	}

	return db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(&users).Error; err != nil {
			return fmt.Errorf("seed users: %w", err)
		}
		if err := tx.Create(&rooms).Error; err != nil {
			return fmt.Errorf("seed rooms: %w", err)
		}
		return nil
	})
}
