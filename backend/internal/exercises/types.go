// Package exercises holds the domain model and JSON-file-backed store for
// every exercise module served by the API.
package exercises

import "encoding/json"

// ModuleID identifies one of the seven training modules.
type ModuleID string

const (
	ModuleChoirTessitura        ModuleID = "choir-tessitura"
	ModuleInstrumentRecognition ModuleID = "instrument-recognition"
	ModuleInstrumentRole        ModuleID = "instrument-role"
	ModulePresenceDetection     ModuleID = "presence-detection"
	ModuleFrequencyID           ModuleID = "frequency-id"
	ModuleDrumEQMatch           ModuleID = "drum-eq-match"
	ModuleCompressionMatch      ModuleID = "compression-match"
	ModuleGateMatch             ModuleID = "gate-match"
	ModuleEffectID              ModuleID = "effect-id"
)

// Module describes a training module for the module-listing endpoint.
type Module struct {
	ID          ModuleID `json:"id"`
	Title       string   `json:"title"`
	Description string   `json:"description"`
	Kind        string   `json:"kind"` // "sample-based" | "synthesis-based"
	Count       int      `json:"exerciseCount"`
}

// Exercise is the full record as stored on disk, answer included. Never
// serialize this type directly to a client before validation.
type Exercise struct {
	ID       string          `json:"id"`
	Module   ModuleID        `json:"module"`
	Prompt   string          `json:"prompt"`
	AudioURL string          `json:"audioUrl,omitempty"`
	// Params carries module-specific setup data that IS safe to reveal
	// up-front (e.g. which EQ bands are available, the frequency range of
	// the slider, the noise type to synthesize). It never contains the
	// answer itself.
	Params json.RawMessage `json:"params,omitempty"`
	// Options are the choices offered to the user in a QCM / multi-select
	// exercise. Safe to reveal.
	Options []Option `json:"options,omitempty"`

	// Answer is never sent to the client directly (see ToPublic).
	Answer json.RawMessage `json:"answer"`
	// Explanation is the short pedagogical note shown after answering.
	Explanation string `json:"explanation"`
	// Tolerance is a module-specific scoring tolerance (e.g. +/- cents,
	// +/- dB, +/- Hz on a log scale). Meaning depends on the module.
	Tolerance float64 `json:"tolerance,omitempty"`
}

// Option is one selectable choice in a QCM/multi-select/binary exercise.
type Option struct {
	ID    string `json:"id"`
	Label string `json:"label"`
}

// PublicExercise is what the API actually returns before an answer is
// submitted: everything except Answer and Explanation.
type PublicExercise struct {
	ID       string          `json:"id"`
	Module   ModuleID        `json:"module"`
	Prompt   string          `json:"prompt"`
	AudioURL string          `json:"audioUrl,omitempty"`
	Params   json.RawMessage `json:"params,omitempty"`
	Options  []Option        `json:"options,omitempty"`
}

// ToPublic strips the answer and explanation so the exercise can be sent to
// the client before it answers.
func (e Exercise) ToPublic() PublicExercise {
	return PublicExercise{
		ID:       e.ID,
		Module:   e.Module,
		Prompt:   e.Prompt,
		AudioURL: e.AudioURL,
		Params:   e.Params,
		Options:  e.Options,
	}
}

// AnswerRequest is the body of POST /api/modules/{module}/exercises/{id}/answer.
// Response shape is intentionally free-form JSON (json.RawMessage) since a
// QCM answer looks nothing like an EQ-matching answer (N band settings) or
// a compressor-matching answer (4 continuous params).
type AnswerRequest struct {
	Answer json.RawMessage `json:"answer"`
}

// AnswerResult is returned after grading.
type AnswerResult struct {
	Correct     bool            `json:"correct"`
	Score       float64         `json:"score"` // 0..1, module-specific grading
	Explanation string          `json:"explanation"`
	Answer      json.RawMessage `json:"answer"` // reveal the true answer now
}
