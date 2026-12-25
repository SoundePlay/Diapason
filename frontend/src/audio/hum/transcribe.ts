import { findKeys } from "./key";
import { transcribeNotes } from "./notes";
import { estimateBpm, fitGrid, quantize } from "./rhythm";
import { trackPitch } from "./track";

export function transcribe(samples: Float32Array) {
  const { notes, tuningCents } = transcribeNotes(trackPitch(samples));
  const keys = findKeys(notes);
  const grid = fitGrid(notes, estimateBpm(notes), true);
  return { notes, tuningCents, keys, grid, score: quantize(notes, grid) };
}

export type Transcription = ReturnType<typeof transcribe>;
