import type { ScoreNote } from "./hum/rhythm";

export const PART_IDS = ["kick", "snare", "closedHat", "openHat", "clap", "tom", "cymbal"] as const;
export type PartId = (typeof PART_IDS)[number];

export interface DrumLine {
  pattern: string;
  tune?: number;
  volume?: number;
}

export type Change =
  | { kind: "drums"; bars?: number; kit?: number; parts?: Partial<Record<PartId, DrumLine>> }
  | { kind: "instrument"; id: number; program: number; bars: number; volume: number; notes: ScoreNote[] }
  | { kind: "removeInstrument"; id: number }
  | { kind: "melody"; notes: ScoreNote[] }
  | { kind: "lyrics"; lines: string[] };

export type ChatEvent =
  | { type: "text"; text: string }
  | { type: "change"; change: Change }
  | { type: "done"; history: unknown[] }
  | { type: "error"; message: string };
