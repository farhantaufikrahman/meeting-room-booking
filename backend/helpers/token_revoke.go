package helpers

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"log"
	"time"

	"github.com/redis/go-redis/v9"
)

func revokedKey(token string) string {
	sum := sha256.Sum256([]byte(token))
	return "revoked:" + hex.EncodeToString(sum[:])
}

func RevokeToken(ctx context.Context, rdb *redis.Client, token string, expiresAt time.Time) error {
	ttl := time.Until(expiresAt)
	if ttl <= 0 {
		return nil
	}
	return rdb.Set(ctx, revokedKey(token), 1, ttl).Err()
}

func IsTokenRevoked(ctx context.Context, rdb *redis.Client, token string) bool {
	if rdb == nil {
		return false
	}
	n, err := rdb.Exists(ctx, revokedKey(token)).Result()
	if err != nil {
		// Sama seperti rate limit: Redis mati tidak boleh membuat semua orang gagal masuk.
		log.Printf("check revoked token: %v", err)
		return false
	}
	return n > 0
}
