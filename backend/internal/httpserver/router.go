// Package httpserver wires routes, middleware and static file serving.
package httpserver

import (
	"log/slog"
	"net/http"
	"path/filepath"
	"time"

	"github.com/soundeplay/diapason/backend/internal/handlers"
)

// NewRouter builds the full HTTP handler: JSON API under /api, static audio
// files under /audio, and a /healthz for Coolify's health check.
func NewRouter(api *handlers.API, dataDir, allowedOrigin string, log *slog.Logger) http.Handler {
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

	return withMiddleware(mux, allowedOrigin, log)
}

// noDirListing prevents the stdlib file server from rendering an HTML
// directory index for /audio/ and its subfolders.
func noDirListing(h http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if len(r.URL.Path) > 0 && r.URL.Path[len(r.URL.Path)-1] == '/' {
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
