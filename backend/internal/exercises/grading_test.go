package exercises

import (
	"encoding/json"
	"testing"
)

func TestGradeGateMatch(t *testing.T) {
	ex := Exercise{
		Module:    ModuleGateMatch,
		Answer:    json.RawMessage(`{"thresholdDb":-20,"attackSec":0.01,"holdSec":0.1,"releaseSec":0.2}`),
		Tolerance: 0.15,
	}

	exact := json.RawMessage(`{"thresholdDb":-20,"attackSec":0.01,"holdSec":0.1,"releaseSec":0.2}`)
	res, err := gradeGateMatch(ex, exact)
	if err != nil {
		t.Fatalf("gradeGateMatch: %v", err)
	}
	if !res.Correct || res.Score != 1 {
		t.Fatalf("exact match should be correct with score 1, got correct=%v score=%v", res.Correct, res.Score)
	}

	farOff := json.RawMessage(`{"thresholdDb":0,"attackSec":0.3,"holdSec":0.5,"releaseSec":1.0}`)
	res, err = gradeGateMatch(ex, farOff)
	if err != nil {
		t.Fatalf("gradeGateMatch: %v", err)
	}
	if res.Correct {
		t.Fatalf("far-off submission should not be correct, got score=%v", res.Score)
	}
}
