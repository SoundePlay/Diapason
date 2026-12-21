package exercises

import (
	"encoding/json"
	"fmt"
	"math"
)

// Grade compares a submitted answer against the stored answer for ex and
// returns a graded result. The JSON shape of both Answer and submitted
// depends on ex.Module — see docs/API.md for the full list.
func Grade(ex Exercise, submitted json.RawMessage) (AnswerResult, error) {
	switch ex.Module {
	case ModuleChoirTessitura, ModuleInstrumentRole, ModuleEffectID:
		return gradeSingleChoice(ex, submitted)
	case ModuleInstrumentRecognition:
		return gradeMultiChoice(ex, submitted)
	case ModulePresenceDetection:
		return gradeBinary(ex, submitted)
	case ModuleFrequencyID:
		return gradeFrequency(ex, submitted)
	case ModuleDrumEQMatch:
		return gradeEQMatch(ex, submitted)
	case ModuleCompressionMatch:
		return gradeCompressionMatch(ex, submitted)
	case ModuleGateMatch:
		return gradeGateMatch(ex, submitted)
	default:
		return AnswerResult{}, fmt.Errorf("no grader registered for module %q", ex.Module)
	}
}

// --- single choice (QCM): { "optionId": "soprano" } ---

type singleChoiceAnswer struct {
	OptionID string `json:"optionId"`
}

func gradeSingleChoice(ex Exercise, submitted json.RawMessage) (AnswerResult, error) {
	var want, got singleChoiceAnswer
	if err := json.Unmarshal(ex.Answer, &want); err != nil {
		return AnswerResult{}, fmt.Errorf("stored answer: %w", err)
	}
	if err := json.Unmarshal(submitted, &got); err != nil {
		return AnswerResult{}, fmt.Errorf("submitted answer: %w", err)
	}
	correct := got.OptionID == want.OptionID
	return finish(ex, correct, boolScore(correct), want)
}

// --- multi choice: { "optionIds": ["violin", "piano"] } ---
// Scored as F1 between the submitted set and the correct set so partial
// credit is possible (e.g. 2 of 3 correct instruments picked, no wrong
// ones added).

type multiChoiceAnswer struct {
	OptionIDs []string `json:"optionIds"`
}

func gradeMultiChoice(ex Exercise, submitted json.RawMessage) (AnswerResult, error) {
	var want, got multiChoiceAnswer
	if err := json.Unmarshal(ex.Answer, &want); err != nil {
		return AnswerResult{}, fmt.Errorf("stored answer: %w", err)
	}
	if err := json.Unmarshal(submitted, &got); err != nil {
		return AnswerResult{}, fmt.Errorf("submitted answer: %w", err)
	}
	wantSet := toSet(want.OptionIDs)
	gotSet := toSet(got.OptionIDs)

	truePositives := 0
	for id := range gotSet {
		if wantSet[id] {
			truePositives++
		}
	}
	var precision, recall float64
	if len(gotSet) > 0 {
		precision = float64(truePositives) / float64(len(gotSet))
	}
	if len(wantSet) > 0 {
		recall = float64(truePositives) / float64(len(wantSet))
	}
	score := 0.0
	if precision+recall > 0 {
		score = 2 * precision * recall / (precision + recall) // F1
	}
	correct := score == 1
	return finish(ex, correct, score, want)
}

func toSet(ids []string) map[string]bool {
	set := make(map[string]bool, len(ids))
	for _, id := range ids {
		set[id] = true
	}
	return set
}

// --- binary presence detection: { "present": true } ---

type binaryAnswer struct {
	Present bool `json:"present"`
}

func gradeBinary(ex Exercise, submitted json.RawMessage) (AnswerResult, error) {
	var want, got binaryAnswer
	if err := json.Unmarshal(ex.Answer, &want); err != nil {
		return AnswerResult{}, fmt.Errorf("stored answer: %w", err)
	}
	if err := json.Unmarshal(submitted, &got); err != nil {
		return AnswerResult{}, fmt.Errorf("submitted answer: %w", err)
	}
	correct := got.Present == want.Present
	return finish(ex, correct, boolScore(correct), want)
}

// --- frequency identification ---
// Two variants share one module:
//   QCM variant:    stored answer { "optionId": "presence" }
//   Slider variant: stored answer { "frequencyHz": 1000 }, submitted
//                   { "frequencyHz": 950 }, graded on log-scale distance
//                   in octaves against ex.Tolerance (in octaves).

type frequencyAnswer struct {
	OptionID    string   `json:"optionId,omitempty"`
	FrequencyHz *float64 `json:"frequencyHz,omitempty"`
}

func gradeFrequency(ex Exercise, submitted json.RawMessage) (AnswerResult, error) {
	var want, got frequencyAnswer
	if err := json.Unmarshal(ex.Answer, &want); err != nil {
		return AnswerResult{}, fmt.Errorf("stored answer: %w", err)
	}
	if err := json.Unmarshal(submitted, &got); err != nil {
		return AnswerResult{}, fmt.Errorf("submitted answer: %w", err)
	}

	if want.OptionID != "" {
		correct := got.OptionID == want.OptionID
		return finish(ex, correct, boolScore(correct), want)
	}

	if want.FrequencyHz == nil || got.FrequencyHz == nil {
		return AnswerResult{}, fmt.Errorf("frequency exercise requires frequencyHz")
	}
	tolerance := ex.Tolerance
	if tolerance <= 0 {
		tolerance = 0.5 // default: within a half-octave
	}
	octaveDistance := math.Abs(math.Log2(*got.FrequencyHz / *want.FrequencyHz))
	score := 1 - octaveDistance/tolerance
	if score < 0 {
		score = 0
	}
	if score > 1 {
		score = 1
	}
	correct := octaveDistance <= tolerance
	return finish(ex, correct, score, want)
}

// --- EQ matching: N bands of { "freq": 100, "gainDb": 3 } ---
// Scored on average gain distance per band (frequency is fixed per band,
// only gain is user-adjustable), tolerance in dB from ex.Tolerance.

type eqBand struct {
	Freq   float64 `json:"freq"`
	GainDb float64 `json:"gainDb"`
}

type eqMatchAnswer struct {
	Bands []eqBand `json:"bands"`
}

func gradeEQMatch(ex Exercise, submitted json.RawMessage) (AnswerResult, error) {
	var want, got eqMatchAnswer
	if err := json.Unmarshal(ex.Answer, &want); err != nil {
		return AnswerResult{}, fmt.Errorf("stored answer: %w", err)
	}
	if err := json.Unmarshal(submitted, &got); err != nil {
		return AnswerResult{}, fmt.Errorf("submitted answer: %w", err)
	}
	if len(got.Bands) != len(want.Bands) {
		return AnswerResult{}, fmt.Errorf("expected %d bands, got %d", len(want.Bands), len(got.Bands))
	}
	tolerance := ex.Tolerance
	if tolerance <= 0 {
		tolerance = 2.0 // +/- 2 dB per band
	}

	gotByFreq := make(map[float64]float64, len(got.Bands))
	for _, b := range got.Bands {
		gotByFreq[b.Freq] = b.GainDb
	}

	var totalScore float64
	allWithinTolerance := true
	for _, target := range want.Bands {
		submittedGain, ok := gotByFreq[target.Freq]
		if !ok {
			return AnswerResult{}, fmt.Errorf("missing band at %.0f Hz in submitted answer", target.Freq)
		}
		distance := math.Abs(submittedGain - target.GainDb)
		bandScore := 1 - distance/tolerance
		if bandScore < 0 {
			bandScore = 0
		}
		if distance > tolerance {
			allWithinTolerance = false
		}
		totalScore += bandScore
	}
	score := totalScore / float64(len(want.Bands))
	return finish(ex, allWithinTolerance, score, want)
}

// --- compression matching: { threshold, ratio, attack, release } ---
// Each parameter has a very different natural range, so distances are
// normalized before averaging: threshold in dB (/24), ratio (/10),
// attack/release in seconds (/1.0).

type compressorAnswer struct {
	ThresholdDb float64 `json:"thresholdDb"`
	Ratio       float64 `json:"ratio"`
	AttackSec   float64 `json:"attackSec"`
	ReleaseSec  float64 `json:"releaseSec"`
}

func gradeCompressionMatch(ex Exercise, submitted json.RawMessage) (AnswerResult, error) {
	var want, got compressorAnswer
	if err := json.Unmarshal(ex.Answer, &want); err != nil {
		return AnswerResult{}, fmt.Errorf("stored answer: %w", err)
	}
	if err := json.Unmarshal(submitted, &got); err != nil {
		return AnswerResult{}, fmt.Errorf("submitted answer: %w", err)
	}

	avgDistance := avgNormDist(
		normDist(got.ThresholdDb, want.ThresholdDb, 24),
		normDist(got.Ratio, want.Ratio, 10),
		normDist(got.AttackSec, want.AttackSec, 1.0),
		normDist(got.ReleaseSec, want.ReleaseSec, 1.0),
	)
	score := 1 - avgDistance
	tolerance := ex.Tolerance
	if tolerance <= 0 {
		tolerance = 0.15 // within 15% average normalized distance
	}
	correct := avgDistance <= tolerance
	return finish(ex, correct, score, want)
}

// --- gate matching: { threshold, attack, hold, release } ---
// Same normalized-distance averaging as compression matching; hold and
// release share a 1s scale with attack, threshold scales like compression.

type gateAnswer struct {
	ThresholdDb float64 `json:"thresholdDb"`
	AttackSec   float64 `json:"attackSec"`
	HoldSec     float64 `json:"holdSec"`
	ReleaseSec  float64 `json:"releaseSec"`
}

func gradeGateMatch(ex Exercise, submitted json.RawMessage) (AnswerResult, error) {
	var want, got gateAnswer
	if err := json.Unmarshal(ex.Answer, &want); err != nil {
		return AnswerResult{}, fmt.Errorf("stored answer: %w", err)
	}
	if err := json.Unmarshal(submitted, &got); err != nil {
		return AnswerResult{}, fmt.Errorf("submitted answer: %w", err)
	}

	avgDistance := avgNormDist(
		normDist(got.ThresholdDb, want.ThresholdDb, 24),
		normDist(got.AttackSec, want.AttackSec, 0.3),
		normDist(got.HoldSec, want.HoldSec, 0.5),
		normDist(got.ReleaseSec, want.ReleaseSec, 1.0),
	)
	score := 1 - avgDistance
	tolerance := ex.Tolerance
	if tolerance <= 0 {
		tolerance = 0.15
	}
	correct := avgDistance <= tolerance
	return finish(ex, correct, score, want)
}

// --- shared helpers ---

// normDist is a 0..1 distance between a and b, normalized by scale (the
// parameter's natural range) and clamped — lets params with very different
// units (dB, ratio, seconds) average together fairly.
func normDist(a, b, scale float64) float64 {
	d := math.Abs(a-b) / scale
	if d > 1 {
		d = 1
	}
	return d
}

func avgNormDist(distances ...float64) float64 {
	var sum float64
	for _, d := range distances {
		sum += d
	}
	return sum / float64(len(distances))
}

func boolScore(correct bool) float64 {
	if correct {
		return 1
	}
	return 0
}

func finish(ex Exercise, correct bool, score float64, wantAnswer any) (AnswerResult, error) {
	revealed, err := json.Marshal(wantAnswer)
	if err != nil {
		return AnswerResult{}, fmt.Errorf("marshal revealed answer: %w", err)
	}
	return AnswerResult{
		Correct:     correct,
		Score:       score,
		Explanation: ex.Explanation,
		Answer:      revealed,
	}, nil
}
