import type { GateParams } from "../gate";

export type CompModel = "standard" | "16t" | "opto" | "bus";
export const COMP_MODELS: Record<CompModel, { label: string }> = {
  standard: { label: "Standard" },
  "16t": { label: "16T" },
  opto: { label: "OptTronik" },
  bus: { label: "Bus" },
};
export const BUS_RATIOS = [2, 4, 10];
export const BUS_ATTACKS = [0.0001, 0.0003, 0.001, 0.003, 0.01, 0.03];
export const BUS_RELEASES = [0.1, 0.3, 0.6, 1.2];

export interface CompState {
  on: boolean;
  model: CompModel;
  thresholdDb: number;
  ratio: number;
  attackSec: number;
  releaseSec: number;
  makeupDb: number;
  kneeDb: number;
  rms: boolean;
  autoRelease: boolean;
  mix: number;
  key: number;
}

export interface DynBandState {
  on: boolean;
  freqHz: number;
  q: number;
  thresholdDb: number;
  rangeDb: number;
}

export const GEQ_FREQS = [
  20, 25, 31.5, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500,
  3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000, 20000,
];

export interface EqBandState {
  type: BiquadFilterType;
  freqHz: number;
  gainDb: number;
  q: number;
}

export interface MultiState {
  on: boolean;
  lowHz: number;
  highHz: number;
  ratio: number;
  lowThrDb: number;
  midThrDb: number;
  highThrDb: number;
  lowGainDb: number;
  midGainDb: number;
  highGainDb: number;
  four: boolean;
  midHz: number;
  hmidThrDb: number;
  hmidGainDb: number;
}

export interface StripState {
  trimDb: number;
  polarity: boolean;
  hpf: { on: boolean; freqHz: number };
  gate: { on: boolean; keyHpfHz: number; keyLpfHz: number } & Required<GateParams>;
  eq: { on: boolean; bands: EqBandState[] };
  deq: { on: boolean; bands: DynBandState[] };
  comp: CompState;
  geq: { on: boolean; gainsDb: number[] };
  limiter: { on: boolean; ceilingDb: number; releaseSec: number };
  lpf: { on: boolean; freqHz: number };
  delay: { on: boolean; ms: number };
  trans: { on: boolean; attack: number; sustain: number };
  multi: MultiState;
  sat: { on: boolean; driveDb: number; outDb: number };
  trem: { on: boolean; rateHz: number; depth: number };
  duck: { on: boolean; key: number; thresholdDb: number; depthDb: number; attackSec: number; releaseSec: number };
  faderDb: number;
  pan: number;
}

export const FADER_MIN_DB = -60;

export const DEFAULT_STRIP: StripState = {
  trimDb: 0,
  polarity: false,
  hpf: { on: false, freqHz: 80 },
  gate: { on: false, thresholdDb: -40, attackSec: 0.001, holdSec: 0.05, releaseSec: 0.1, rangeDb: 80, keyHpfHz: 20, keyLpfHz: 20000 },
  eq: {
    on: false,
    bands: [
      { type: "lowshelf", freqHz: 100, gainDb: 0, q: 0.7 },
      { type: "peaking", freqHz: 400, gainDb: 0, q: 1 },
      { type: "peaking", freqHz: 2500, gainDb: 0, q: 1 },
      { type: "highshelf", freqHz: 8000, gainDb: 0, q: 0.7 },
    ],
  },
  deq: {
    on: false,
    bands: [
      { on: true, freqHz: 300, q: 1.5, thresholdDb: -30, rangeDb: 6 },
      { on: true, freqHz: 7000, q: 2, thresholdDb: -36, rangeDb: 6 },
      { on: false, freqHz: 2500, q: 1.5, thresholdDb: -30, rangeDb: 6 },
      { on: false, freqHz: 120, q: 1.2, thresholdDb: -24, rangeDb: 6 },
    ],
  },
  comp: {
    on: false,
    model: "standard",
    thresholdDb: -20,
    ratio: 4,
    attackSec: 0.01,
    releaseSec: 0.15,
    makeupDb: 0,
    kneeDb: 0,
    rms: false,
    autoRelease: true,
    mix: 1,
    key: -1,
  },
  geq: { on: false, gainsDb: GEQ_FREQS.map(() => 0) },
  limiter: { on: false, ceilingDb: -1, releaseSec: 0.05 },
  lpf: { on: false, freqHz: 12000 },
  delay: { on: false, ms: 0 },
  trans: { on: false, attack: 0, sustain: 0 },
  multi: { on: false, lowHz: 200, highHz: 3000, ratio: 3, lowThrDb: -24, midThrDb: -24, highThrDb: -30, lowGainDb: 0, midGainDb: 0, highGainDb: 0, four: false, midHz: 1200, hmidThrDb: -27, hmidGainDb: 0 },
  sat: { on: false, driveDb: 9, outDb: 0 },
  trem: { on: false, rateHz: 5, depth: 0.5 },
  duck: { on: false, key: -1, thresholdDb: -35, depthDb: 12, attackSec: 0.01, releaseSec: 0.4 },
  faderDb: 0,
  pan: 0,
};
