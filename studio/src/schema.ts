import { z } from "zod";

const note = z.object({
  pitch: z.number().int().min(0).max(127).describe("MIDI note number; for drums, the General MIDI drum key (36 kick, 38 snare, 42 closed hi-hat…)"),
  step: z.number().int().min(0).max(100_000).describe("Start, in steps from the beginning (4 steps per beat, 16 per 4/4 bar)"),
  steps: z.number().int().min(1).max(1024),
  velocity: z.number().int().min(1).max(127),
});

export const track = z.object({
  name: z.string().min(1).max(40),
  soundfont: z.string(),
  bank: z.number().int().min(0).max(128).default(0),
  program: z.number().int().min(0).max(127),
  drums: z.boolean().default(false).describe("True for a drum kit: bank 128 presets, played on the drum channel"),
  volume: z.number().int().min(0).max(127).optional(),
  pan: z.number().min(-1).max(1).optional(),
  notes: z.array(note).max(20_000),
});
