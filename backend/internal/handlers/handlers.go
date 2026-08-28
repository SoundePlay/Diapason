// Package handlers implements the HTTP handlers for the exercise API.
package handlers

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"

	"github.com/soundeplay/diapason/backend/internal/exercises"
)

type API struct {
	store *exercises.Store
	log   *slog.Logger
}

func New(store *exercises.Store, log *slog.Logger) *API {
	return &API{store: store, log: log}
}

// GET /api/modules
func (a *API) ListModules(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, a.store.Modules())
}

// GET /api/modules/{module}/exercises
func (a *API) ListExercises(w http.ResponseWriter, r *http.Request) {
	module := exercises.ModuleID(r.PathValue("module"))
	list, err := a.store.List(module)
	if err != nil {
		a.writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, list)
}

// GET /api/modules/{module}/exercises/random
func (a *API) RandomExercise(w http.ResponseWriter, r *http.Request) {
	module := exercises.ModuleID(r.PathValue("module"))
	ex, err := a.store.Random(module)
	if err != nil {
		a.writeStoreError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, ex)
}

// POST /api/modules/{module}/exercises/{id}/answer
func (a *API) SubmitAnswer(w http.ResponseWriter, r *http.Request) {
	module := exercises.ModuleID(r.PathValue("module"))
	id := r.PathValue("id")

	var req exercises.AnswerRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid JSON body")
		return
	}
	if len(req.Answer) == 0 {
		writeError(w, http.StatusBadRequest, `missing "answer" field`)
		return
	}

	ex, err := a.store.Get(id)
	if err != nil {
		a.writeStoreError(w, err)
		return
	}
	if ex.Module != module {
		writeError(w, http.StatusNotFound, "exercise not found in this module")
		return
	}

	result, err := exercises.Grade(ex, req.Answer)
	if err != nil {
		a.log.Error("grading failed", "exerciseId", id, "err", err)
		writeError(w, http.StatusBadRequest, "could not grade this answer: "+err.Error())
		return
	}
	writeJSON(w, http.StatusOK, result)
}

func (a *API) writeStoreError(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, exercises.ErrModuleNotFound):
		writeError(w, http.StatusNotFound, "unknown module")
	case errors.Is(err, exercises.ErrExerciseNotFound):
		writeError(w, http.StatusNotFound, "exercise not found")
	default:
		a.log.Error("store error", "err", err)
		writeError(w, http.StatusInternalServerError, "internal error")
	}
}

func writeJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(body)
}

func writeError(w http.ResponseWriter, status int, message string) {
	writeJSON(w, status, map[string]string{"error": message})
}
