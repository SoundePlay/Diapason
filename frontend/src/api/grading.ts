import type { AnswerResult, ModuleId, Option } from "./types";

// Grading runs in the browser (the site is static). Ported 1:1 from the Go
// server it replaces; scores are 0..1, `correct` is the pass/fail verdict.

/** An exercise as stored in src/data/exercises/*.json, answer included. */
export interface Exercise {
  id: string;
  module: ModuleId;
  prompt: string;
  audioUrl?: string;
  params?: unknown;
  options?: Option[];
  answer: any; // eslint-disable-line @typescript-eslint/no-explicit-any -- shape depends on the module
  explanation: string;
  tolerance?: number;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
/** 0..1 distance normalized by the parameter's natural range, so dB, ratios
 * and seconds can be averaged together fairly. */
const normDist = (a: number, b: number, scale: number) => Math.min(1, Math.abs(a - b) / scale);
const avg = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function score(ex: Exercise, got: any): { correct: boolean; score: number } {
  const want = ex.answer;
  const tol = (fallback: number) => (ex.tolerance && ex.tolerance > 0 ? ex.tolerance : fallback);
  const bool = (ok: boolean) => ({ correct: ok, score: ok ? 1 : 0 });

  switch (ex.module) {
    case "choir-tessitura":
    case "instrument-role":
    case "effect-id":
      return bool(got.optionId === want.optionId);

    case "instrument-recognition": {
      // F1 between picked and correct sets: partial credit for partial picks.
      const wantSet = new Set<string>(want.optionIds);
      const gotSet = new Set<string>(got.optionIds ?? []);
      const tp = [...gotSet].filter((id) => wantSet.has(id)).length;
      const p = gotSet.size ? tp / gotSet.size : 0;
      const r = wantSet.size ? tp / wantSet.size : 0;
      const f1 = p + r > 0 ? (2 * p * r) / (p + r) : 0;
      return { correct: f1 === 1, score: f1 };
    }

    case "presence-detection":
      return bool(got.present === want.present);

    case "frequency-id": {
      if (want.optionId !== undefined) return bool(got.optionId === want.optionId);
      // Slider variant: distance in octaves, tolerance in octaves.
      const octaves = Math.abs(Math.log2(got.frequencyHz / want.frequencyHz));
      const t = tol(0.5);
      return { correct: octaves <= t, score: clamp01(1 - octaves / t) };
    }

    case "drum-eq-match": {
      // Gain-only matching per fixed band, tolerance in dB.
      const t = tol(2);
      const gotByFreq = new Map<number, number>(got.bands.map((b: { freq: number; gainDb: number }) => [b.freq, b.gainDb]));
      const dists = want.bands.map((b: { freq: number; gainDb: number }) => Math.abs((gotByFreq.get(b.freq) ?? Infinity) - b.gainDb));
      return { correct: dists.every((d: number) => d <= t), score: avg(dists.map((d: number) => clamp01(1 - d / t))) };
    }

    case "compression-match": {
      const d = avg([
        normDist(got.thresholdDb, want.thresholdDb, 24),
        normDist(got.ratio, want.ratio, 10),
        normDist(got.attackSec, want.attackSec, 1),
        normDist(got.releaseSec, want.releaseSec, 1),
      ]);
      return { correct: d <= tol(0.15), score: 1 - d };
    }

    case "gate-match": {
      const d = avg([
        normDist(got.thresholdDb, want.thresholdDb, 24),
        normDist(got.attackSec, want.attackSec, 0.3),
        normDist(got.holdSec, want.holdSec, 0.5),
        normDist(got.releaseSec, want.releaseSec, 1),
      ]);
      return { correct: d <= tol(0.15), score: 1 - d };
    }
  }
}

export function grade<TAnswer>(ex: Exercise, submitted: unknown): AnswerResult<TAnswer> {
  return { ...score(ex, submitted), explanation: ex.explanation, answer: ex.answer };
}
