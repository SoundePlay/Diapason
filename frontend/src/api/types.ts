export type ModuleId =
  | "choir-tessitura"
  | "instrument-recognition"
  | "instrument-role"
  | "presence-detection"
  | "frequency-id"
  | "drum-eq-match"
  | "compression-match"
  | "gate-match"
  | "effect-id";

export interface ModuleInfo {
  id: ModuleId;
  title: string;
  description: string;
  kind: "sample-based" | "synthesis-based";
  exerciseCount: number;
}

export interface Option {
  id: string;
  label: string;
}

export interface PublicExercise<TParams = unknown> {
  id: string;
  module: ModuleId;
  prompt: string;
  audioUrl?: string;
  params?: TParams;
  options?: Option[];
}

export interface AnswerResult<TAnswer = unknown> {
  correct: boolean;
  score: number; // 0..1
  explanation: string;
  answer: TAnswer;
}

// --- module 5: frequency-id ---

export interface FrequencyIdParams {
  noiseType: "pink" | "music";
  sourceUrl?: string;
  filterType: BiquadFilterType;
  centerFreqHz: number;
  gainDb: number;
  qFactor: number;
  answerMode: "qcm" | "slider";
  sliderRangeHz?: [number, number];
}

export type FrequencyIdAnswer =
  | { optionId: string }
  | { frequencyHz: number };

// --- module 6: drum-eq-match ---

export interface DrumEqMatchParams {
  sourceType: "synth-drum-loop";
  bpm: number;
  userBands: number[];
  gainRangeDbMin: number;
  gainRangeDbMax: number;
  /** Target curve, needed client-side to render the "reference" A/B voice
   * since all audio is synthesized in-browser (see docs/API.md — this is
   * the accepted trade-off for synthesis-based modules). */
  targetCurve: EqBand[];
}

export interface EqBand {
  freq: number;
  gainDb: number;
}

export interface EqMatchAnswer {
  bands: EqBand[];
}

// --- module 7: compression-match ---

export interface CompressionMatchParams {
  sourceType: "synth-drum-loop";
  bpm: number;
  thresholdDbMin: number;
  thresholdDbMax: number;
  ratioMin: number;
  ratioMax: number;
  attackSecMin: number;
  attackSecMax: number;
  releaseSecMin: number;
  releaseSecMax: number;
  /** Target compressor settings, needed client-side to render the
   * "reference" A/B voice — same trade-off as DrumEqMatchParams.targetCurve. */
  targetParams: CompressorAnswer;
}

export interface CompressorAnswer {
  thresholdDb: number;
  ratio: number;
  attackSec: number;
  releaseSec: number;
}

// --- module 8: gate-match ---

export interface GateMatchParams {
  sourceType: "synth-drum-loop";
  bpm: number;
  thresholdDbMin: number;
  thresholdDbMax: number;
  attackSecMin: number;
  attackSecMax: number;
  holdSecMin: number;
  holdSecMax: number;
  releaseSecMin: number;
  releaseSecMax: number;
  /** Target gate settings, needed client-side to render the "reference"
   * A/B voice — same trade-off as CompressionMatchParams.targetParams. */
  targetParams: GateAnswer;
}

export interface GateAnswer {
  thresholdDb: number;
  attackSec: number;
  holdSec: number;
  releaseSec: number;
}

// --- module 9: effect-id ---

/** The "after" processing. It names the answer, but the browser needs it to
 * synthesize the clip — same trade-off as frequency-id's centerFreqHz. */
export type EffectSpec =
  | { kind: "none" }
  | ({ kind: "eq" } & { type: BiquadFilterType; frequencyHz: number; gainDb: number; q: number })
  | ({ kind: "compression" } & CompressorAnswer)
  | ({ kind: "gate" } & GateAnswer)
  | { kind: "distortion"; amount: number }
  | { kind: "reverb"; decaySec: number; wet: number };

export interface EffectIdParams {
  sourceType: "synth-drum-loop" | "pink-noise";
  bpm?: number;
  effect: EffectSpec;
}
