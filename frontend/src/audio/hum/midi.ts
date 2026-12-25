import type { Key } from "./key";
import { STEPS_PER_BEAT, type ScoreNote } from "./rhythm";

const PPQ = 480;
const TICKS_PER_STEP = PPQ / STEPS_PER_BEAT;

const vlq = (value: number) => {
  const bytes = [value & 0x7f];
  for (let v = value >> 7; v > 0; v >>= 7) bytes.unshift((v & 0x7f) | 0x80);
  return bytes;
};
const u32 = (v: number) => [(v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff];
const ascii = (text: string) => [...text].map((c) => c.charCodeAt(0));

export function sharpsOf({ tonic, mode }: Pick<Key, "tonic" | "mode">) {
  const major = mode === "major" ? tonic : (tonic + 3) % 12;
  const sharps = (major * 7) % 12;
  return sharps > 6 ? sharps - 12 : sharps;
}

export interface Part {
  notes: ScoreNote[];
  channel?: number;
  bank?: number;
  program?: number;
  volume?: number;
  pan?: number;
}

type Event = [tick: number, order: number, bytes: number[]];

function setup({ channel = 0, bank, program, volume, pan }: Part): Event[] {
  const control = (number: number, value: number): Event => [0, 0, [0xb0 | channel, number, value]];
  return [
    ...(bank === undefined ? [] : [control(0, bank)]),
    ...(program === undefined ? [] : [[0, 0, [0xc0 | channel, program]] as Event]),
    ...(volume === undefined ? [] : [control(7, volume)]),
    ...(pan === undefined ? [] : [control(10, pan)]),
  ];
}

function noteEvents({ notes, channel = 0 }: Part, from: number): Event[] {
  return notes.flatMap((n): Event[] => [
    [(n.step - from) * TICKS_PER_STEP, 2, [0x90 | channel, n.midi, n.velocity]],
    [(n.step - from + n.steps) * TICKS_PER_STEP, 1, [0x80 | channel, n.midi, 0]],
  ]);
}

export function toMidiFile(parts: Part[], bpm: number, key: Pick<Key, "tonic" | "mode">, from = 0) {
  const tempo = Math.round(60e6 / bpm);
  const events: Event[] = [
    [0, 0, [0xff, 0x51, 0x03, (tempo >> 16) & 0xff, (tempo >> 8) & 0xff, tempo & 0xff]],
    [0, 0, [0xff, 0x58, 0x04, 4, 2, 24, 8]],
    [0, 0, [0xff, 0x59, 0x02, sharpsOf(key) & 0xff, key.mode === "minor" ? 1 : 0]],
    ...parts.flatMap(setup),
    ...parts.flatMap((part) => noteEvents(part, from)),
  ];
  events.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let last = 0;
  const track = events.flatMap(([tick, , bytes]) => {
    const delta = tick - last;
    last = tick;
    return [...vlq(delta), ...bytes];
  });
  track.push(0, 0xff, 0x2f, 0x00);
  return new Uint8Array([...ascii("MThd"), ...u32(6), 0, 0, 0, 1, (PPQ >> 8) & 0xff, PPQ & 0xff, ...ascii("MTrk"), ...u32(track.length), ...track]);
}
