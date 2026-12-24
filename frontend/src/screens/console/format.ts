import { FADER_MIN_DB } from "../../audio/strip/state";

export const db = (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(1)} dB`;
export const hz = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(v >= 10000 ? 0 : 1)} kHz` : `${Math.round(v)} Hz`);
export const shortHz = (v: number) => (v >= 1000 ? `${+(v / 1000).toFixed(1)} kHz` : `${Math.round(v)} Hz`);
export const exactHz = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1)} kHz` : `${Math.round(v)} Hz`);
export const ms = (v: number) => (v < 0.01 ? `${(v * 1000).toFixed(1)} ms` : `${Math.round(v * 1000)} ms`);
export const duration = (v: number) => (v < 1 ? `${Math.round(v * 1000)} ms` : `${v.toFixed(1)} s`);
export const seconds = (v: number) => `${v.toFixed(v < 1 ? 2 : 1)} s`;
export const milliseconds = (v: number) => `${Math.round(v)} ms`;
export const percent = (v: number) => `${Math.round(v * 100)} %`;
export const fader = (v: number) => (v <= FADER_MIN_DB ? "−∞" : db(v));
export const pan = (v: number) => (Math.abs(v) < 0.005 ? "C" : `${v < 0 ? "L" : "R"}${Math.round(Math.abs(v) * 100)}`);
export const geqBand = (f: number) => (f >= 1000 ? `${f / 1000}k` : `${f}`);
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
