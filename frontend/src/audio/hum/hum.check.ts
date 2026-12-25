import assert from "node:assert/strict";
import { findKeys } from "./key";
import { sharpsOf, toMidiFile } from "./midi";
import { stepSeconds } from "./rhythm";
import { HUM_RATE } from "./track";
import { transcribe } from "./transcribe";

const TUNING = 0.3;
const melody: [midi: number, step: number, steps: number][] = [
  [67, 0, 2], [69, 2, 2], [71, 4, 4], [67, 8, 4], [74, 12, 4],
  [72, 16, 2], [71, 18, 2], [69, 20, 4], [67, 24, 6], [66, 30, 2],
  [67, 32, 4], [71, 36, 4], [74, 40, 2], [76, 42, 2], [74, 44, 4],
  [71, 48, 4], [69, 52, 4], [67, 56, 8],
];

let seed = 7;
const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function hum(bpm: number, lead: number) {
  const step = stepSeconds(bpm);
  const total = lead + (64 + 4) * step;
  const out = new Float32Array(Math.ceil(total * HUM_RATE));
  let phase = 0;
  for (const [midi, at, steps] of melody) {
    const start = lead + at * step + (random() - 0.5) * 0.04;
    const end = lead + (at + steps) * step - 0.06 + (random() - 0.5) * 0.03;
    const loud = 0.25 + 0.2 * random();
    for (let i = Math.floor(start * HUM_RATE); i < end * HUM_RATE; i++) {
      const t = i / HUM_RATE - start;
      const cents = 0.25 * Math.sin(2 * Math.PI * 5.5 * t);
      const hz = 440 * 2 ** ((midi + TUNING + cents - 69) / 12);
      phase += (2 * Math.PI * hz) / HUM_RATE;
      const env = Math.min(1, t / 0.03, (end - i / HUM_RATE) / 0.03);
      out[i] = loud * env * (Math.sin(phase) + 0.5 * Math.sin(2 * phase) + 0.25 * Math.sin(3 * phase));
    }
  }
  for (let i = 0; i < out.length; i++) out[i] += (random() - 0.5) * 0.004;
  return out;
}

for (const [bpm, lead] of [[96, 0.37], [72, 1.1], [128, 0.05], [140, 0.6]]) {
  const result = transcribe(hum(bpm, lead));
  assert.deepEqual(result.notes.map((n) => n.midi), melody.map(([m]) => m), `pitches at ${bpm}`);
  assert.ok(Math.abs(result.tuningCents - TUNING * 100) <= 8, `tuning ${result.tuningCents}`);
  assert.equal(result.keys[0].name, "Sol majeur");
  const ratio = [0.5, 1, 2].find((r) => Math.abs(result.grid.bpm - bpm * r) <= r);
  assert.ok(ratio, `bpm ${result.grid.bpm} for ${bpm}`);
  const first = result.score[0].step;
  assert.deepEqual(result.score.map((n) => [n.midi, (n.step - first) / ratio, n.steps / ratio]), melody, `rhythm at ${bpm}`);
}

assert.equal(findKeys([{ start: 0, end: 1, midi: 57, velocity: 80 }, { start: 1, end: 2, midi: 60, velocity: 80 }, { start: 2, end: 3, midi: 64, velocity: 80 }, { start: 3, end: 3.5, midi: 62, velocity: 80 }, { start: 3.5, end: 4, midi: 59, velocity: 80 }, { start: 4, end: 6, midi: 57, velocity: 80 }])[0].name, "La mineur");
assert.equal(sharpsOf({ tonic: 7, mode: "major" }), 1);
assert.equal(sharpsOf({ tonic: 5, mode: "major" }), -1);
assert.equal(sharpsOf({ tonic: 4, mode: "minor" }), 1);
assert.equal(sharpsOf({ tonic: 2, mode: "minor" }), -1);

const file = toMidiFile([{ notes: [{ midi: 60, step: 20, steps: 4, velocity: 100 }] }], 120, { tonic: 0, mode: "major" }, 16);
const text = String.fromCharCode(...file.slice(0, 4)) + String.fromCharCode(...file.slice(14, 18));
assert.equal(text, "MThdMTrk");
const track = [...file.slice(22)];
assert.deepEqual(track.slice(0, 7), [0, 0xff, 0x51, 3, 0x07, 0xa1, 0x20]);
assert.deepEqual(track.slice(-14), [0x83, 0x60, 0x90, 60, 100, 0x83, 0x60, 0x80, 60, 0, 0, 0xff, 0x2f, 0]);
assert.equal(new DataView(file.buffer).getUint32(18), track.length);
const drums = [...toMidiFile([{ notes: [{ midi: 36, step: 0, steps: 1, velocity: 90 }], channel: 9, program: 25, volume: 100, pan: 32 }], 90, { tonic: 9, mode: "minor" }).slice(22)];
assert.deepEqual(drums.slice(21, 33), [0, 0xc9, 25, 0, 0xb9, 7, 100, 0, 0xb9, 10, 32, 0]);
assert.deepEqual(drums.slice(33, 36), [0x99, 36, 90]);
console.log("hum.check ok");
