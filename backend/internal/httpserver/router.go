// Package httpserver wires routes, middleware and static file serving.
package httpserver

import (
	"log/slog"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/soundeplay/diapason/backend/internal/handlers"
)

// NewRouter builds the full HTTP handler: JSON API under /api, static audio
// files under /audio, and a /healthz for Coolify's health check. When
// staticDir is non-empty it also serves the built frontend at / — the
// single-container deployment, where the SPA and the API share an origin.
func NewRouter(api *handlers.API, dataDir, allowedOrigin, staticDir string, log *slog.Logger) http.Handler {
	mux := http.NewServeMux()

	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte("ok"))
	})

	mux.HandleFunc("GET /api/modules", api.ListModules)
	mux.HandleFunc("GET /api/modules/{module}/exercises", api.ListExercises)
	mux.HandleFunc("GET /api/modules/{module}/exercises/random", api.RandomExercise)
	mux.HandleFunc("POST /api/modules/{module}/exercises/{id}/answer", api.SubmitAnswer)

	audioDir := filepath.Join(dataDir, "audio")
	fileServer := http.FileServer(http.Dir(audioDir))
	mux.Handle("GET /audio/", http.StripPrefix("/audio/", noDirListing(fileServer)))

	// Registered last and least specific: ServeMux prefers the patterns
	// above, so this only ever sees non-API paths.
	if staticDir != "" {
		mux.Handle("GET /", spa(staticDir))
		// Without this, an unknown /api path would fall through to the SPA
		// handler and answer a fetch() with HTML and a 200.
		mux.Handle("GET /api/", http.NotFoundHandler())
	}

	return withMiddleware(mux, allowedOrigin, log)
}

// spa serves Vite's build output: real files are served as-is, everything
// else falls back to index.html so React Router can resolve the route
// client-side (a deep link like /modules/frequency-id is not a file).
func spa(staticDir string) http.Handler {
	fileServer := http.FileServer(http.Dir(staticDir))
	indexPath := filepath.Join(staticDir, "index.html")

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// r.URL.Path is always rooted for server requests, so Clean cannot
		// escape staticDir.
		candidate := filepath.Join(staticDir, filepath.Clean(r.URL.Path))

		if !isFile(candidate) {
			// index.html must never be cached, otherwise browsers keep
			// pointing at the previous build's hashed asset names.
			w.Header().Set("Cache-Control", "no-cache")
			http.ServeFile(w, r, indexPath)
			return
		}

		// Vite fingerprints everything under /assets/, so those URLs are
		// safe to cache forever (this replaces frontend/nginx.conf).
		if strings.HasPrefix(r.URL.Path, "/assets/") {
			w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
		}
		fileServer.ServeHTTP(w, r)
	})
}

func isFile(path string) bool {
	info, err := os.Stat(path)
	return err == nil && !info.IsDir()
}

// noDirListing prevents the stdlib file server from rendering an HTML
// directory index for /audio/ and its subfolders.
func noDirListing(h http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// StripPrefix leaves an empty path for "/audio/" itself, which the
		// trailing-slash check below would let through to the file server.
		if r.URL.Path == "" || strings.HasSuffix(r.URL.Path, "/") {
			http.NotFound(w, r)
			return
		}
		h.ServeHTTP(w, r)
	})
}

func withMiddleware(next http.Handler, allowedOrigin string, log *slog.Logger) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", allowedOrigin)
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}

		start := time.Now()
		next.ServeHTTP(w, r)
		log.Info("request", "method", r.Method, "path", r.URL.Path, "duration", time.Since(start))
	})
}
