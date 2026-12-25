export const HUM_RATE = 16000;
export const HOP = 160;
const WINDOW = 400;
const MIN_HZ = 65;
const MAX_HZ = 1000;
const THRESHOLD = 0.15;
const HARMONIC_THRESHOLD = 0.3;
const TAU_MIN = Math.floor(HUM_RATE / MAX_HZ);
const TAU_MAX = Math.ceil(HUM_RATE / MIN_HZ);
const SILENCE_DB = -35;

export interface Frame {
  time: number;
  midi: number | null;
  rms: number;
}

const toMidi = (hz: number) => 69 + 12 * Math.log2(hz / 440);

function difference(x: Float32Array, at: number, d: Float64Array) {
  for (let tau = 1; tau <= TAU_MAX; tau++) {
    let sum = 0;
    for (let j = at; j < at + WINDOW; j++) {
      const v = x[j] - x[j + tau];
      sum += v * v;
    }
    d[tau] = sum;
  }
  let running = 0;
  for (let tau = 1; tau <= TAU_MAX; tau++) {
    running += d[tau];
    d[tau] = running > 0 ? (d[tau] * tau) / running : 1;
  }
}

function refine(d: Float64Array, tau: number) {
  const [a, b, c] = [d[tau - 1], d[tau], d[tau + 1]];
  const curve = a + c - 2 * b;
  return curve > 0 ? tau + (a - c) / (2 * curve) : tau;
}

function dipNear(d: Float64Array, center: number) {
  let best = Math.round(center);
  for (let tau = best - 2; tau <= best + 2; tau++) if (tau >= TAU_MIN && d[tau] < d[best]) best = tau;
  return best;
}

function shortest(d: Float64Array, tau: number) {
  for (const k of [3, 2]) {
    if (tau / k < TAU_MIN) continue;
    const sub = dipNear(d, tau / k);
    if (d[sub] < HARMONIC_THRESHOLD) return sub;
  }
  return tau;
}

function periodAt(x: Float32Array, at: number, d: Float64Array) {
  difference(x, at, d);
  for (let tau = TAU_MIN; tau < TAU_MAX; tau++) {
    if (d[tau] >= THRESHOLD) continue;
    while (tau + 1 < TAU_MAX && d[tau + 1] < d[tau]) tau++;
    return refine(d, shortest(d, tau));
  }
  return null;
}

function rmsAt(x: Float32Array, at: number) {
  let sum = 0;
  for (let j = at; j < at + WINDOW; j++) sum += x[j] * x[j];
  return Math.sqrt(sum / WINDOW);
}

export function trackPitch(x: Float32Array): Frame[] {
  const d = new Float64Array(TAU_MAX + 2);
  const starts = Array.from({ length: Math.max(0, Math.floor((x.length - WINDOW - TAU_MAX - 1) / HOP)) }, (_, k) => k * HOP);
  const levels = starts.map((at) => rmsAt(x, at));
  const floor = Math.max(1e-3, Math.max(0, ...levels) * 10 ** (SILENCE_DB / 20));
  return starts.map((at, k) => {
    const period = levels[k] > floor ? periodAt(x, at, d) : null;
    return { time: (at + WINDOW / 2) / HUM_RATE, midi: period ? toMidi(HUM_RATE / period) : null, rms: levels[k] };
  });
}
