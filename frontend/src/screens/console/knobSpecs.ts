import type { FxParams } from "../../audio/fx/types";
import { FADER_MIN_DB } from "../../audio/strip/state";
import { db, duration, exactHz, fader, hz, milliseconds, ms, percent, seconds } from "./format";
import type { HelpTopic } from "./help/texts";

export interface KnobSpec<K extends string = string> {
  key: K;
  label: string;
  min: number;
  max: number;
  step?: number;
  log?: boolean;
  bipolar?: boolean;
  format: (v: number) => string;
}

export type KnobShape = Omit<KnobSpec, "key">;

const threshold = (key: string, label: string): KnobSpec => ({ key, label, min: -60, max: 0, step: 0.5, format: db });
const bandGain = (key: string, label: string): KnobSpec => ({ key, label, min: 0, max: 18, step: 0.5, format: db });
const oneDecimalDb = (v: number) => `${v.toFixed(1)} dB`;
const ratioToOne = (v: number) => `${v.toFixed(1)}:1`;
const q = (v: number) => v.toFixed(1);

export type ModuleKey = "hpf" | "lpf" | "delay" | "trans" | "multi" | "sat" | "trem" | "duck" | "gate";

export const MODULES: Record<ModuleKey, { title: string; help: HelpTopic; knobs: KnobSpec[] }> = {
  hpf: { title: "HPF", help: "hpf", knobs: [{ key: "freqHz", label: "Freq", min: 20, max: 1000, log: true, step: 1, format: hz }] },
  lpf: { title: "LPF", help: "lpf", knobs: [{ key: "freqHz", label: "Freq", min: 1000, max: 20000, step: 1, log: true, format: exactHz }] },
  delay: { title: "Délai de voie", help: "delayLine", knobs: [{ key: "ms", label: "Délai", min: 0, max: 100, step: 0.1, format: (v) => `${v.toFixed(1)} ms` }] },
  trans: {
    title: "Transient shaper",
    help: "trans",
    knobs: [
      { key: "attack", label: "Attaque", min: -1, max: 1, step: 0.01, bipolar: true, format: percent },
      { key: "sustain", label: "Sustain", min: -1, max: 1, step: 0.01, bipolar: true, format: percent },
    ],
  },
  multi: {
    title: "Compresseur multibande",
    help: "multi",
    knobs: [
      { key: "lowHz", label: "Coupure 1", min: 40, max: 800, step: 1, log: true, format: exactHz },
      { key: "midHz", label: "Coupure méd.", min: 400, max: 5000, step: 1, log: true, format: exactHz },
      { key: "highHz", label: "Coupure 2", min: 1000, max: 10000, step: 1, log: true, format: exactHz },
      { key: "ratio", label: "Ratio", min: 1, max: 10, step: 0.1, format: ratioToOne },
      threshold("lowThrDb", "Seuil grave"),
      threshold("midThrDb", "Seuil méd."),
      threshold("hmidThrDb", "Seuil h.méd."),
      threshold("highThrDb", "Seuil aigu"),
      bandGain("lowGainDb", "Gain grave"),
      bandGain("midGainDb", "Gain méd."),
      bandGain("hmidGainDb", "Gain h.méd."),
      bandGain("highGainDb", "Gain aigu"),
    ],
  },
  sat: {
    title: "Saturation",
    help: "sat",
    knobs: [
      { key: "driveDb", label: "Drive", min: 0, max: 30, step: 0.5, format: db },
      { key: "outDb", label: "Sortie", min: -18, max: 6, step: 0.5, bipolar: true, format: db },
    ],
  },
  trem: {
    title: "Trémolo",
    help: "trem",
    knobs: [
      { key: "rateHz", label: "Vitesse", min: 0.5, max: 15, log: true, format: (v) => `${v.toFixed(1)} Hz` },
      { key: "depth", label: "Depth", min: 0, max: 1, step: 0.01, format: percent },
    ],
  },
  duck: {
    title: "Ducker",
    help: "duck",
    knobs: [
      threshold("thresholdDb", "Seuil"),
      { key: "depthDb", label: "Baisse", min: 0, max: 30, step: 0.5, format: db },
      { key: "attackSec", label: "Attack", min: 0.001, max: 0.2, log: true, format: duration },
      { key: "releaseSec", label: "Release", min: 0.05, max: 2, log: true, format: duration },
    ],
  },
  gate: {
    title: "Gate",
    help: "gate",
    knobs: [
      { key: "thresholdDb", label: "Thresh", min: -72, max: 0, step: 0.5, format: db },
      { key: "rangeDb", label: "Range", min: 0, max: 80, step: 1, format: (v) => `${Math.round(v)} dB` },
      { key: "attackSec", label: "Attack", min: 0.0001, max: 0.05, log: true, format: ms },
      { key: "holdSec", label: "Hold", min: 0.001, max: 1, log: true, format: ms },
      { key: "releaseSec", label: "Release", min: 0.005, max: 2, log: true, format: ms },
      { key: "keyHpfHz", label: "Key HPF", min: 20, max: 2000, log: true, step: 1, format: hz },
      { key: "keyLpfHz", label: "Key LPF", min: 200, max: 20000, log: true, step: 1, format: hz },
    ],
  },
};

const FOUR_BAND_ONLY = ["midHz", "hmidThrDb", "hmidGainDb"];

export const moduleKnobs = (key: ModuleKey, values: object) =>
  key === "multi" && !(values as { four?: boolean }).four ? MODULES[key].knobs.filter((k) => !FOUR_BAND_ONLY.includes(k.key)) : MODULES[key].knobs;

export const EQ_GAIN: KnobSpec<"gainDb"> = { key: "gainDb", label: "Gain", min: -18, max: 18, step: 0.5, bipolar: true, format: db };
export const EQ_FREQ: KnobSpec<"freqHz"> = { key: "freqHz", label: "Freq", min: 20, max: 20000, log: true, step: 1, format: hz };
export const EQ_Q: KnobSpec<"q"> = { key: "q", label: "Q", min: 0.3, max: 10, log: true, step: 0.1, format: q };

export const DEQ_KNOBS: KnobSpec<"freqHz" | "q" | "thresholdDb" | "rangeDb">[] = [
  { key: "freqHz", label: "Freq", min: 40, max: 16000, log: true, step: 1, format: hz },
  { key: "q", label: "Q", min: 0.5, max: 8, log: true, step: 0.1, format: q },
  { key: "thresholdDb", label: "Thresh", min: -60, max: 0, step: 0.5, format: db },
  { key: "rangeDb", label: "Range", min: 0, max: 18, step: 0.5, format: (v) => `−${v.toFixed(1)} dB` },
];

export const compThreshold = (label: string): KnobSpec<"thresholdDb"> => ({ key: "thresholdDb", label, min: -46, max: 0, step: 0.5, format: db });
export const COMP_RATIO: KnobSpec<"ratio"> = { key: "ratio", label: "Ratio", min: 1, max: 20, log: true, step: 0.1, format: ratioToOne };
export const COMP_TIMING: KnobSpec<"attackSec" | "releaseSec" | "kneeDb">[] = [
  { key: "attackSec", label: "Attack", min: 0.0003, max: 0.3, log: true, format: ms },
  { key: "releaseSec", label: "Release", min: 0.01, max: 1, log: true, format: ms },
  { key: "kneeDb", label: "Knee", min: 0, max: 12, step: 0.5, format: oneDecimalDb },
];
export const COMP_OUTPUT: KnobSpec<"makeupDb" | "mix">[] = [
  { key: "makeupDb", label: "Gain", min: 0, max: 24, step: 0.5, format: db },
  { key: "mix", label: "Mix", min: 0, max: 1, step: 0.01, format: percent },
];

export const LIMITER_KNOBS: KnobSpec<"ceilingDb" | "releaseSec">[] = [
  { key: "ceilingDb", label: "Plafond", min: -24, max: 0, step: 0.5, format: db },
  { key: "releaseSec", label: "Release", min: 0.005, max: 1, log: true, format: ms },
];

export const FX_KNOBS: Record<keyof FxParams, KnobShape> = {
  decaySec: { label: "Decay", min: 0.1, max: 8, log: true, format: seconds },
  preDelayMs: { label: "Pre-delay", min: 0, max: 200, step: 1, format: milliseconds },
  dampHz: { label: "Coupe-haut", min: 1000, max: 20000, log: true, step: 1, format: hz },
  timeMs: { label: "Temps", min: 20, max: 2000, log: true, step: 1, format: milliseconds },
  feedback: { label: "Feedback", min: 0, max: 0.95, step: 0.01, format: percent },
  rateHz: { label: "Vitesse", min: 0.05, max: 5, log: true, format: (v) => `${v.toFixed(2)} Hz` },
  depth: { label: "Depth", min: 0, max: 1, step: 0.01, format: percent },
};

export const sendSpec = (label: string): KnobShape => ({ label, min: FADER_MIN_DB, max: 10, step: 0.5, format: fader });
