import type { MixState } from "../audio/Mixer";
import type { HelpTopic } from "./consoleHelp";

export interface KnobSpec {
  key: string;
  label: string;
  min: number;
  max: number;
  step?: number;
  log?: boolean;
  bipolar?: boolean;
  format: (v: number) => string;
}

const dB = (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(1)} dB`;
const freq = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1)} kHz` : `${Math.round(v)} Hz`);
const time = (v: number) => (v < 1 ? `${Math.round(v * 1000)} ms` : `${v.toFixed(1)} s`);
const percent = (v: number) => `${Math.round(v * 100)} %`;
const threshold = (key: string, label: string): KnobSpec => ({ key, label, min: -60, max: 0, step: 0.5, format: dB });
const gain = (key: string, label: string): KnobSpec => ({ key, label, min: 0, max: 18, step: 0.5, format: dB });

export type ModuleKey = "lpf" | "delay" | "trans" | "multi" | "sat" | "trem" | "duck";

export const MODULES: Record<ModuleKey, { title: string; help: HelpTopic; knobs: KnobSpec[] }> = {
  lpf: { title: "LPF", help: "lpf", knobs: [{ key: "freqHz", label: "Freq", min: 1000, max: 20000, step: 1, log: true, format: freq }] },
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
      { key: "lowHz", label: "Coupure 1", min: 40, max: 800, step: 1, log: true, format: freq },
      { key: "highHz", label: "Coupure 2", min: 1000, max: 10000, step: 1, log: true, format: freq },
      { key: "ratio", label: "Ratio", min: 1, max: 10, step: 0.1, format: (v) => `${v.toFixed(1)}:1` },
      threshold("lowThrDb", "Seuil grave"),
      threshold("midThrDb", "Seuil méd."),
      threshold("highThrDb", "Seuil aigu"),
      gain("lowGainDb", "Gain grave"),
      gain("midGainDb", "Gain méd."),
      gain("highGainDb", "Gain aigu"),
    ],
  },
  sat: {
    title: "Saturation",
    help: "sat",
    knobs: [
      { key: "driveDb", label: "Drive", min: 0, max: 30, step: 0.5, format: dB },
      { key: "outDb", label: "Sortie", min: -18, max: 6, step: 0.5, bipolar: true, format: dB },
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
      { key: "depthDb", label: "Baisse", min: 0, max: 30, step: 0.5, format: dB },
      { key: "attackSec", label: "Attack", min: 0.001, max: 0.2, log: true, format: time },
      { key: "releaseSec", label: "Release", min: 0.05, max: 2, log: true, format: time },
    ],
  },
};

const SCENES_KEY = "diapason.scenes";

export function getScenes(): Record<string, MixState> {
  try {
    return JSON.parse(localStorage.getItem(SCENES_KEY) ?? "{}");
  } catch {
    return {};
  }
}

export const sameTracks = (a: MixState, b: MixState) =>
  a.channels.length === b.channels.length && a.channels.every((c, i) => c.name === b.channels[i].name);

export function saveScene(slot: number, mix: MixState) {
  const scenes = { ...getScenes(), [slot]: { ...mix, listen: null } };
  localStorage.setItem(SCENES_KEY, JSON.stringify(scenes));
  return scenes;
}

export function tapTempoMs(taps: number[]): number | null {
  const recent = taps.filter((t, i) => i === taps.length - 1 || taps[i + 1] - t < 2000).slice(-5);
  if (recent.length < 2) return null;
  return Math.round(Math.min(2000, Math.max(20, (recent[recent.length - 1] - recent[0]) / (recent.length - 1))));
}

export function clock(sec: number) {
  const whole = Math.floor(sec + 0.001);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

export function parseClock(text: string): number | null {
  const found = /^\s*(?:(\d+)\s*:\s*)?(\d+(?:[.,]\d+)?)\s*$/.exec(text);
  return found ? Number(found[1] ?? 0) * 60 + Number(found[2].replace(",", ".")) : null;
}
