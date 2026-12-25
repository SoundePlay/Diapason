import { PITCH_NAMES, type Key, type Mode } from "./hum/key";
import type { ScoreNote } from "./hum/rhythm";

const SCALES: Record<Mode, number[]> = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10] };
export const SPAN = 24;
export const LOWEST = 24;
export const HIGHEST = 96;

export type Scale = Pick<Key, "tonic" | "mode">;

export const pitchName = (midi: number) => `${PITCH_NAMES[midi % 12]}${Math.floor(midi / 12) - 2}`;

const degree = (midi: number, tonic: number) => (midi - tonic + 144) % 12;

export const clampLow = (low: number) => Math.min(HIGHEST - SPAN, Math.max(LOWEST, low));

export function lowOf(notes: ScoreNote[], { tonic }: Scale) {
  const lowest = notes.length ? Math.min(...notes.map((n) => n.midi)) : 48 + tonic;
  return clampLow(lowest - degree(lowest, tonic));
}

export function pitchRows(low: number, { tonic, mode }: Scale, chromatic: boolean, notes: ScoreNote[]) {
  const rows = new Set(notes.map((n) => n.midi));
  for (let midi = low; midi <= low + SPAN; midi++) if (chromatic || SCALES[mode].includes(degree(midi, tonic))) rows.add(midi);
  return [...rows].sort((a, b) => b - a);
}

export const noteAt = (notes: ScoreNote[], midi: number, step: number) => notes.find((n) => n.midi === midi && n.step <= step && step < n.step + n.steps);

export function toggleNote(notes: ScoreNote[], midi: number, step: number, length: number, limit: number) {
  const hit = noteAt(notes, midi, step);
  if (hit) return notes.filter((n) => n !== hit);
  const next = Math.min(limit, ...notes.filter((n) => n.midi === midi && n.step > step).map((n) => n.step));
  return [...notes, { midi, step, steps: Math.min(length, next - step), velocity: 100 }].sort((a, b) => a.step - b.step || a.midi - b.midi);
}
