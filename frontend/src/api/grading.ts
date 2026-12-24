import type { AnswerResult, CompressorAnswer, EqMatchAnswer, FrequencyIdAnswer, GateAnswer, ModuleId, Option } from "./types";

export interface Answers {
  "choir-tessitura": { optionId: string };
  "instrument-role": { optionId: string };
  "effect-id": { optionId: string };
  "instrument-recognition": { optionIds: string[] };
  "presence-detection": { present: boolean };
  "frequency-id": FrequencyIdAnswer;
  "drum-eq-match": EqMatchAnswer;
  "compression-match": CompressorAnswer;
  "gate-match": GateAnswer;
}

export interface Exercise {
  id: string;
  module: ModuleId;
  prompt: string;
  audioUrl?: string;
  params?: unknown;
  options?: Option[];
  answer: unknown;
  explanation: string;
  tolerance?: number;
}

type Score = { correct: boolean; score: number };
type Grader<K extends ModuleId> = (got: Answers[K], want: Answers[K], tolerance: (fallback: number) => number) => Score;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const factor = (got: number, want: number, limit: number) => Math.abs(Math.log(got / want)) / Math.log(limit);
const avg = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
const bool = (correct: boolean): Score => ({ correct, score: correct ? 1 : 0 });
const perKnob = (errors: number[]): Score => ({
  correct: errors.every((e) => e <= 1),
  score: errors.reduce((sum, e) => sum + Math.max(0, 1 - e / 2), 0) / errors.length,
});

const sameOption = (got: { optionId: string }, want: { optionId: string }) => bool(got.optionId === want.optionId);

function f1Score(got: { optionIds: string[] }, want: { optionIds: string[] }): Score {
  const wanted = new Set(want.optionIds);
  const picked = new Set(got.optionIds);
  const hits = [...picked].filter((id) => wanted.has(id)).length;
  const precision = picked.size ? hits / picked.size : 0;
  const recall = wanted.size ? hits / wanted.size : 0;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  return { correct: f1 === 1, score: f1 };
}

const frequencyScore: Grader<"frequency-id"> = (got, want, tolerance) => {
  if ("optionId" in want) return bool("optionId" in got && got.optionId === want.optionId);
  const octaves = "frequencyHz" in got ? Math.abs(Math.log2(got.frequencyHz / want.frequencyHz)) : Infinity;
  const limit = tolerance(0.5);
  return { correct: octaves <= limit, score: clamp01(1 - octaves / limit) };
};

const eqCurveScore: Grader<"drum-eq-match"> = (got, want, tolerance) => {
  const limit = tolerance(2);
  const gainByFreq = new Map(got.bands.map((b) => [b.freq, b.gainDb]));
  const distances = want.bands.map((b) => Math.abs((gainByFreq.get(b.freq) ?? Infinity) - b.gainDb));
  return { correct: distances.every((d) => d <= limit), score: avg(distances.map((d) => clamp01(1 - d / limit))) };
};

const compressionScore: Grader<"compression-match"> = (got, want) =>
  perKnob([
    Math.abs(got.thresholdDb - want.thresholdDb) / 5,
    factor(got.ratio, want.ratio, 1.8),
    factor(got.attackSec, want.attackSec, 4),
    factor(got.releaseSec, want.releaseSec, 4),
  ]);

const gateScore: Grader<"gate-match"> = (got, want) =>
  perKnob([
    Math.abs(got.thresholdDb - want.thresholdDb) / 4,
    factor(got.attackSec, want.attackSec, 4),
    Math.abs(got.holdSec - want.holdSec) / 0.1,
    factor(got.releaseSec, want.releaseSec, 4),
  ]);

const GRADERS: { [K in ModuleId]: Grader<K> } = {
  "choir-tessitura": sameOption,
  "instrument-role": sameOption,
  "effect-id": sameOption,
  "instrument-recognition": f1Score,
  "presence-detection": (got, want) => bool(got.present === want.present),
  "frequency-id": frequencyScore,
  "drum-eq-match": eqCurveScore,
  "compression-match": compressionScore,
  "gate-match": gateScore,
};

function score<K extends ModuleId>(module: K, ex: Exercise, got: unknown): Score {
  const grader: Grader<K> = GRADERS[module];
  const tolerance = (fallback: number) => (ex.tolerance && ex.tolerance > 0 ? ex.tolerance : fallback);
  return grader(got as Answers[K], ex.answer as Answers[K], tolerance);
}

export function grade<TAnswer>(ex: Exercise, submitted: unknown): AnswerResult<TAnswer> {
  return { ...score(ex.module, ex, submitted), explanation: ex.explanation, answer: ex.answer as TAnswer };
}
