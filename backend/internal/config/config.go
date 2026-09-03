// Package config reads runtime configuration from environment variables.
// Everything has a sane default so the server runs with zero config for
// local development; Coolify overrides via env vars at deploy time.
package config

import "os"

type Config struct {

	Addr string
	// DataDir holds modules.json, exercises/*.json and audio/*.
	DataDir string

	AllowedOrigin string

	StaticDir string
}

func Load() Config {
	addr := getEnv("DIAPASON_ADDR", ":8080")
	if port := os.Getenv("PORT"); port != "" {
		addr = ":" + port
	}

	return Config{
		Addr:          addr,
		DataDir:       getEnv("DIAPASON_DATA_DIR", "./data"),
		AllowedOrigin: getEnv("DIAPASON_ALLOWED_ORIGIN", "*"),
		StaticDir:     getEnv("DIAPASON_STATIC_DIR", ""),
	}
}

func getEnv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
