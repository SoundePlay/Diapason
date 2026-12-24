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
  score: number;
  explanation: string;
  answer: TAnswer;
}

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

export interface DrumEqMatchParams {
  sourceType: "synth-drum-loop";
  bpm: number;
  userBands: number[];
  gainRangeDbMin: number;
  gainRangeDbMax: number;
  targetCurve: EqBand[];
}

export interface EqBand {
  freq: number;
  gainDb: number;
}

export interface EqMatchAnswer {
  bands: EqBand[];
}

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
  targetParams: CompressorAnswer;
}

export interface CompressorAnswer {
  thresholdDb: number;
  ratio: number;
  attackSec: number;
  releaseSec: number;
}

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
  targetParams: GateAnswer;
}

export interface GateAnswer {
  thresholdDb: number;
  attackSec: number;
  holdSec: number;
  releaseSec: number;
}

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
