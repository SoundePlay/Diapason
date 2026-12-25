import { PITCH_NAMES } from "../../frontend/src/audio/hum/key";
import { firstBar, STEPS_PER_BEAT, stepSeconds } from "../../frontend/src/audio/hum/rhythm";
import { transcribe } from "../../frontend/src/audio/hum/transcribe";
import { existsSync } from "node:fs";
import { inWork, run } from "./files";

export async function decode(path: string, rate: number) {
  const { stdout } = await run("ffmpeg", ["-loglevel", "error", "-i", path, "-ac", "1", "-ar", String(rate), "-f", "f32le", "-"], { encoding: "buffer", maxBuffer: 1 << 30 });
  return new Float32Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + stdout.length));
}

export async function analyzeHum(file: string) {
  const path = inWork(file);
  if (!existsSync(path)) throw new Error(`Fichier introuvable : ${file}`);
  const { score, keys, grid, tuningCents } = transcribe(await decode(path, 16000));
  const from = firstBar(score);
  const last = score[score.length - 1];
  return {
    bpm: grid.bpm,
    key: keys[0]?.name,
    otherKeys: keys.slice(1, 3).map((k) => k.name),
    tuningCents,
    stepsPerBeat: STEPS_PER_BEAT,
    bars: last ? Math.ceil((last.step + last.steps - from) / (STEPS_PER_BEAT * 4)) : 0,
    voice: { file, startSeconds: Math.round((grid.origin + from * stepSeconds(grid.bpm)) * 1000) / 1000 },
    melody: score.map((n) => ({ pitch: n.midi, name: PITCH_NAMES[n.midi % 12], step: n.step - from, steps: n.steps, velocity: n.velocity })),
  };
}
