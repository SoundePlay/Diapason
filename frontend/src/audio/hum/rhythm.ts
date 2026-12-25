import type { HummedNote } from "./notes";

const MIN_BPM = 60;
const MAX_BPM = 180;
const PREFERRED_BPM = 105;
const PREFERENCE_OCTAVES = 0.6;
export const STEPS_PER_BEAT = 4;
const LEGATO_SECONDS = 0.15;
const MIN_SNAP_SECONDS = 0.12;

export interface Grid {
  bpm: number;
  origin: number;
}

export interface ScoreNote {
  midi: number;
  step: number;
  steps: number;
  velocity: number;
}

const weightOf = (n: HummedNote) => Math.min(1, n.end - n.start);

function coherence(notes: HummedNote[], period: number) {
  let re = 0, im = 0, total = 0;
  for (const n of notes) {
    const angle = (2 * Math.PI * n.start) / period;
    const w = weightOf(n);
    re += w * Math.cos(angle);
    im += w * Math.sin(angle);
    total += w;
  }
  return { strength: total ? Math.hypot(re, im) / total : 0, angle: Math.atan2(im, re) };
}

const preference = (bpm: number) => Math.exp(-0.5 * (Math.log2(bpm / PREFERRED_BPM) / PREFERENCE_OCTAVES) ** 2);
const beatOf = (bpm: number) => 60 / bpm;

export function estimateBpm(notes: HummedNote[]) {
  let best = { bpm: PREFERRED_BPM, score: -1 };
  for (let bpm = MIN_BPM; bpm <= MAX_BPM; bpm += 0.1) {
    const beat = beatOf(bpm);
    const score = coherence(notes, beat / 2).strength * (0.5 + 0.5 * coherence(notes, beat).strength) * preference(bpm);
    if (score > best.score) best = { bpm, score };
  }
  return best.bpm;
}

function onBeatOrigin(notes: HummedNote[], bpm: number) {
  const eighth = beatOf(bpm) / 2;
  const { angle } = coherence(notes, eighth);
  const origin = (angle / (2 * Math.PI)) * eighth;
  const weightAt = (parity: number) =>
    notes.reduce((sum, n) => sum + (((Math.round((n.start - origin) / eighth) % 2) + 2) % 2 === parity ? weightOf(n) : 0), 0);
  return weightAt(0) >= weightAt(1) ? origin : origin + eighth;
}

function regress(notes: HummedNote[], { bpm, origin }: Grid): Grid {
  const step = stepSeconds(bpm);
  const points = notes.map((n) => ({ k: Math.round((n.start - origin) / step), t: n.start }));
  const mean = (f: (p: (typeof points)[number]) => number) => points.reduce((s, p) => s + f(p), 0) / points.length;
  const [mk, mt] = [mean((p) => p.k), mean((p) => p.t)];
  const spread = mean((p) => (p.k - mk) ** 2);
  if (!spread) return { bpm, origin };
  const slope = mean((p) => (p.k - mk) * (p.t - mt)) / spread;
  return { bpm: 60 / (slope * STEPS_PER_BEAT), origin: mt - slope * mk };
}

export const stepSeconds = (bpm: number) => beatOf(bpm) / STEPS_PER_BEAT;

export function fitGrid(notes: HummedNote[], bpm: number, refineBpm: boolean): Grid {
  let grid = { bpm, origin: onBeatOrigin(notes, bpm) };
  if (!refineBpm || notes.length < 4) return grid;
  for (let i = 0; i < 2; i++) grid = regress(notes, grid);
  return { bpm: Math.round(grid.bpm * 10) / 10, origin: grid.origin };
}

export function quantize(notes: HummedNote[], { bpm, origin }: Grid): ScoreNote[] {
  const step = stepSeconds(bpm);
  const snap = step < MIN_SNAP_SECONDS ? 2 : 1;
  const at = (t: number) => Math.round((t - origin) / step / snap) * snap;
  const placed = notes.map((n, i) => {
    const start = at(n.start);
    const next = notes[i + 1];
    const end = next && next.start - n.end < LEGATO_SECONDS ? at(next.start) : at(n.end);
    return { midi: n.midi, step: start, steps: Math.max(snap, end - start), velocity: n.velocity };
  });
  return placed.filter((n, i) => i === 0 || n.step > placed[i - 1].step);
}

export const firstBar = (score: ScoreNote[]) => (score.length ? Math.floor(score[0].step / (STEPS_PER_BEAT * 4)) * STEPS_PER_BEAT * 4 : 0);
