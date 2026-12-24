import { clamp } from "../format";

export const FREQS = Float32Array.from({ length: 200 }, (_, i) => 20 * Math.pow(1000, i / 199));
export const fracX = (f: number) => Math.log(f / 20) / Math.log(1000);
export const fracY = (d: number) => 0.5 - (clamp(d, -18, 18) / 18) * (56 / 120);
export const freqAt = (x: number) => Math.round(20 * Math.pow(1000, x));
export const gainAt = (y: number) => clamp(Math.round(((0.5 - y) / (56 / 120)) * 18 * 2) / 2, -18, 18);
export const curvePath = (curve: Float32Array) =>
  Array.from(FREQS, (f, i) => `${i ? "L" : "M"}${(fracX(f) * 400).toFixed(1)} ${(fracY(curve[i]) * 120).toFixed(1)}`).join(" ");

export const FREQ_LINES: [number, string][] = [
  [20, "20 Hz"], [50, "50"], [100, "100"], [200, "200"], [500, "500"],
  [1000, "1 kHz"], [2000, "2k"], [5000, "5k"], [10000, "10k"], [20000, "20 kHz"],
];
export const DB_LINES = [12, 6, 0, -6, -12];
