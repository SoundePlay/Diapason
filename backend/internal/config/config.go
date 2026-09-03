// Package config reads runtime configuration from environment variables.
// Everything has a sane default so the server runs with zero config for
// local development; Coolify overrides via env vars at deploy time.
package config

import "os"

type Config struct {
	// Addr is the TCP address the HTTP server listens on.
	Addr string
	// DataDir holds modules.json, exercises/*.json and audio/*.
	DataDir string
	// AllowedOrigin is sent as Access-Control-Allow-Origin. Set to the
	// deployed frontend's origin in production; "*" is fine for local dev
	// since there is no auth/cookies to leak.
	AllowedOrigin string
	// StaticDir holds the built frontend (Vite's dist/). When set, the
	// server also serves the SPA at / — that's the single-container
	// deployment. Empty (the default) keeps the server API-only, which is
	// what local dev wants since Vite serves the frontend itself.
	StaticDir string
}

func Load() Config {
	return Config{
		Addr:          getEnv("DIAPASON_ADDR", ":8080"),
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
