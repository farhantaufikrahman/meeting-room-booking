package config

import (
	"errors"
	"os"
	"strings"

	"github.com/joho/godotenv"
)

type Config struct {
	Port           string
	DatabaseURL    string
	RedisAddr      string
	SeedData       bool
	JWTSecret      string
	TrustedProxies []string
}

func Load() (Config, error) {

	_ = godotenv.Load()

	cfg := Config{
		Port:        os.Getenv("PORT"),
		DatabaseURL: os.Getenv("DATABASE_URL"),
		RedisAddr:   os.Getenv("REDIS_ADDR"),
		SeedData:    os.Getenv("SEED_DATA") == "true",
		JWTSecret:   os.Getenv("JWT_SECRET"),
		TrustedProxies: strings.FieldsFunc(os.Getenv("TRUSTED_PROXIES"), func(r rune) bool {
			return r == ',' || r == ' '
		}),
	}
	if cfg.Port == "" {
		cfg.Port = "8080"
	}
	if cfg.DatabaseURL == "" || cfg.RedisAddr == "" || cfg.JWTSecret == "" {
		return Config{}, errors.New("DATABASE_URL, REDIS_ADDR and JWT_SECRET are required")
	}
	return cfg, nil
}
