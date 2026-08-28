package exercises

import (
	"encoding/json"
	"fmt"
	"math/rand"
	"os"
	"path/filepath"
	"sync"
)

// Store loads exercise definitions from flat JSON files on disk and serves
// them from memory. No database: the whole catalog easily fits in RAM and
// changes rarely (adding an exercise is adding a JSON entry + an audio
// file).
type Store struct {
	mu        sync.RWMutex
	modules   []Module
	byModule  map[ModuleID][]Exercise
	byID      map[string]Exercise // exerciseID -> exercise, for the answer endpoint
	rng       *rand.Rand
}

// NewStore loads data/modules.json and data/exercises/*.json from dataDir.
func NewStore(dataDir string) (*Store, error) {
	s := &Store{
		byModule: make(map[ModuleID][]Exercise),
		byID:     make(map[string]Exercise),
		rng:      rand.New(rand.NewSource(rand.Int63())),
	}

	modulesPath := filepath.Join(dataDir, "modules.json")
	raw, err := os.ReadFile(modulesPath)
	if err != nil {
		return nil, fmt.Errorf("read modules.json: %w", err)
	}
	if err := json.Unmarshal(raw, &s.modules); err != nil {
		return nil, fmt.Errorf("parse modules.json: %w", err)
	}

	exercisesDir := filepath.Join(dataDir, "exercises")
	entries, err := os.ReadDir(exercisesDir)
	if err != nil {
		return nil, fmt.Errorf("read exercises dir: %w", err)
	}
	for _, entry := range entries {
		if entry.IsDir() || filepath.Ext(entry.Name()) != ".json" {
			continue
		}
		path := filepath.Join(exercisesDir, entry.Name())
		raw, err := os.ReadFile(path)
		if err != nil {
			return nil, fmt.Errorf("read %s: %w", entry.Name(), err)
		}
		var batch []Exercise
		if err := json.Unmarshal(raw, &batch); err != nil {
			return nil, fmt.Errorf("parse %s: %w", entry.Name(), err)
		}
		for _, ex := range batch {
			if ex.ID == "" || ex.Module == "" {
				return nil, fmt.Errorf("%s: exercise missing id or module", entry.Name())
			}
			if _, dup := s.byID[ex.ID]; dup {
				return nil, fmt.Errorf("%s: duplicate exercise id %q", entry.Name(), ex.ID)
			}
			s.byModule[ex.Module] = append(s.byModule[ex.Module], ex)
			s.byID[ex.ID] = ex
		}
	}

	// exerciseCount in modules.json is informational only; recompute it
	// from what actually loaded so the two can never drift.
	for i := range s.modules {
		s.modules[i].Count = len(s.byModule[s.modules[i].ID])
	}

	return s, nil
}

// Modules returns the list of modules with live exercise counts.
func (s *Store) Modules() []Module {
	s.mu.RLock()
	defer s.mu.RUnlock()
	out := make([]Module, len(s.modules))
	copy(out, s.modules)
	return out
}

// ErrModuleNotFound is returned when a module id doesn't exist.
var ErrModuleNotFound = fmt.Errorf("module not found")

// ErrExerciseNotFound is returned when an exercise id doesn't exist.
var ErrExerciseNotFound = fmt.Errorf("exercise not found")

// List returns every exercise (public view) for a module.
func (s *Store) List(module ModuleID) ([]PublicExercise, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	batch, ok := s.byModule[module]
	if !ok {
		return nil, ErrModuleNotFound
	}
	out := make([]PublicExercise, len(batch))
	for i, ex := range batch {
		out[i] = ex.ToPublic()
	}
	return out, nil
}

// Random returns one random exercise (public view) from a module.
func (s *Store) Random(module ModuleID) (PublicExercise, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	batch, ok := s.byModule[module]
	if !ok {
		return PublicExercise{}, ErrModuleNotFound
	}
	if len(batch) == 0 {
		return PublicExercise{}, ErrExerciseNotFound
	}
	return batch[s.rng.Intn(len(batch))].ToPublic(), nil
}

// Get returns the full exercise (answer included) by id, for internal
// grading use only.
func (s *Store) Get(id string) (Exercise, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	ex, ok := s.byID[id]
	if !ok {
		return Exercise{}, ErrExerciseNotFound
	}
	return ex, nil
}
