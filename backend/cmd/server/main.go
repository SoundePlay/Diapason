// Command server runs the Diapason API: it serves exercise metadata and
// static audio files. No database — everything is loaded from flat JSON
// files under DIAPASON_DATA_DIR at startup.
package main

import (
	"log/slog"
	"net/http"
	"os"

	"github.com/soundeplay/diapason/backend/internal/config"
	"github.com/soundeplay/diapason/backend/internal/exercises"
	"github.com/soundeplay/diapason/backend/internal/handlers"
	"github.com/soundeplay/diapason/backend/internal/httpserver"
)

func main() {
	log := slog.New(slog.NewJSONHandler(os.Stdout, nil))

	cfg := config.Load()

	store, err := exercises.NewStore(cfg.DataDir)
	if err != nil {
		log.Error("failed to load exercise data", "err", err)
		os.Exit(1)
	}

	api := handlers.New(store, log)
	router := httpserver.NewRouter(api, cfg.DataDir, cfg.AllowedOrigin, cfg.StaticDir, log)

	log.Info("diapason api starting", "addr", cfg.Addr, "dataDir", cfg.DataDir, "staticDir", cfg.StaticDir)
	if err := http.ListenAndServe(cfg.Addr, router); err != nil {
		log.Error("server stopped", "err", err)
		os.Exit(1)
	}
}
