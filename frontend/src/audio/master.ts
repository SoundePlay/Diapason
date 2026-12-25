import { dbToGain, peakOf } from "./levels";

export const RATE = 48000;
export const PEAK_CEILING_DB = -1;
const STEP = RATE / 10;
const STEPS_PER_BLOCK = 4;
const SHELF = { b: [1.53512485958697, -2.69169618940638, 1.19839281085285], a: [-1.69065929318241, 0.73248077421585] };
const HIGHPASS = { b: [1, -2, 1], a: [-1.99004745483398, 0.99007225036621] };

type Biquad = typeof SHELF;

function filter(x: Float32Array, { b, a }: Biquad) {
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = b[0] * x[i] + b[1] * x1 + b[2] * x2 - a[0] * y1 - a[1] * y2;
    x2 = x1;
    x1 = x[i];
    y2 = y1;
    y1 = v;
    y[i] = v;
  }
  return y;
}

function stepPowers(x: Float32Array) {
  const w = filter(filter(x, SHELF), HIGHPASS);
  return Array.from({ length: Math.floor(w.length / STEP) }, (_, k) => {
    let sum = 0;
    for (let i = k * STEP; i < (k + 1) * STEP; i++) sum += w[i] * w[i];
    return sum;
  });
}

const lufsOf = (power: number) => -0.691 + 10 * Math.log10(power);
const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;

export function loudness(channels: Float32Array[]) {
  const steps = channels.map(stepPowers);
  const total = steps[0].map((_, k) => steps.reduce((sum, s) => sum + s[k], 0));
  const blocks = total.slice(STEPS_PER_BLOCK - 1).map((_, k) => total.slice(k, k + STEPS_PER_BLOCK).reduce((a, b) => a + b, 0) / (STEP * STEPS_PER_BLOCK));
  const loud = blocks.filter((p) => lufsOf(p) > -70);
  if (!loud.length) return -Infinity;
  const gate = lufsOf(mean(loud)) - 10;
  return lufsOf(mean(loud.filter((p) => lufsOf(p) > gate)));
}

export const peakDbOf = (channels: Float32Array[]) => 20 * Math.log10(Math.max(...channels.map(peakOf)) || 1e-6);

export const measure = (channels: Float32Array[]) => ({ lufs: loudness(channels), peakDb: peakDbOf(channels) });

export const cut = (channels: Float32Array[], start: number, end: number) => channels.map((c) => c.slice(Math.round(start * RATE), Math.round(end * RATE)));

function fade(samples: Float32Array, inSamples: number, outSamples: number) {
  const last = samples.length - 1;
  const fadeIn = Math.min(inSamples, samples.length);
  const fadeOut = Math.min(outSamples, samples.length);
  for (let i = 0; i < fadeIn; i++) samples[i] *= i / fadeIn;
  for (let i = 0; i < fadeOut; i++) samples[last - i] *= i / fadeOut;
}

export interface FinishOptions {
  fadeIn: number;
  fadeOut: number;
  target: number | null;
}

export function finish(raw: Float32Array[], { fadeIn, fadeOut, target }: FinishOptions) {
  const channels = raw.map((c) => c.slice());
  channels.forEach((c) => fade(c, Math.round(fadeIn * RATE), Math.round(fadeOut * RATE)));
  const { lufs, peakDb } = measure(channels);
  let gainDb = target === null || !Number.isFinite(lufs) ? 0 : target - lufs;
  const capped = target !== null && peakDb + gainDb > PEAK_CEILING_DB;
  if (capped) gainDb = PEAK_CEILING_DB - peakDb;
  const gain = dbToGain(gainDb);
  for (const c of channels) for (let i = 0; i < c.length; i++) c[i] *= gain;
  return { channels, lufs: lufs + gainDb, peakDb: peakDb + gainDb, capped };
}
