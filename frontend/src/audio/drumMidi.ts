import { hitSteps, loopSteps, MAX_BARS, PARTS, STEPS_PER_BAR, type DrumPattern } from "./drumGrid";
import { toMidiFile } from "./hum/midi";

export interface Rhythm {
  bars: number;
  rows: { key: number; steps: boolean[] }[];
}

const NOT_MIDI = "Ce fichier n'est pas un MIDI lisible.";
const DRUM_CHANNEL = 9;
const ALSO: Record<number, number> = { 43: 5, 47: 5, 50: 5, 52: 6, 55: 6, 57: 6, 59: 6 };

const partOf = (key: number) => {
  const part = PARTS.findIndex((p) => p.sounds.some(([known]) => known === key));
  return part < 0 ? ALSO[key] : part;
};

function noteOns(data: Uint8Array) {
  const number = (at: number, length: number) => data.subarray(at, at + length).reduce((sum, byte) => sum * 256 + byte, 0);
  const tag = (at: number) => String.fromCharCode(...data.subarray(at, at + 4));
  const division = number(12, 2);
  if (tag(0) !== "MThd" || !division || division & 0x8000) throw new Error(NOT_MIDI);
  const notes: { channel: number; key: number; step: number }[] = [];
  for (let chunk = 8 + number(4, 4); chunk + 8 <= data.length; chunk += 8 + number(chunk + 4, 4)) {
    if (tag(chunk) !== "MTrk") continue;
    const end = Math.min(data.length, chunk + 8 + number(chunk + 4, 4));
    let at = chunk + 8;
    let tick = 0;
    let status = 0;
    const length = () => {
      let value = 0;
      let byte: number;
      do {
        byte = data[at++];
        value = value * 128 + (byte & 0x7f);
      } while (byte & 0x80 && at < end);
      return value;
    };
    while (at < end) {
      tick += length();
      const byte = data[at];
      if (byte === 0xff || byte === 0xf0 || byte === 0xf7) {
        at += byte === 0xff ? 2 : 1;
        const skipped = length();
        at += skipped;
        continue;
      }
      if (byte & 0x80) status = data[at++];
      const kind = status & 0xf0;
      if (kind === 0x90 && data[at + 1] > 0) notes.push({ channel: status & 0x0f, key: data[at], step: Math.round(tick / (division / 4)) });
      at += kind === 0xc0 || kind === 0xd0 ? 1 : 2;
    }
  }
  return notes;
}

export function readDrumMidi(data: Uint8Array): { rhythm: Rhythm; cut: boolean } {
  const all = noteOns(data);
  const onDrums = all.filter((n) => n.channel === DRUM_CHANNEL);
  const hits = (onDrums.length ? onDrums : all).filter((n) => partOf(n.key) !== undefined);
  if (!hits.length) throw new Error("Aucune note de batterie dans ce fichier.");
  const start = Math.floor(hits.reduce((first, n) => Math.min(first, n.step), Infinity) / STEPS_PER_BAR) * STEPS_PER_BAR;
  const last = hits.reduce((latest, n) => Math.max(latest, n.step - start), 0);
  const bars = Math.min(MAX_BARS, Math.floor(last / STEPS_PER_BAR) + 1);
  const rows = PARTS.map((part, i) => {
    const mine = hits.filter((n) => partOf(n.key) === i);
    const on = new Set(mine.map((n) => n.step - start));
    const key = mine.find((n) => part.sounds.some(([known]) => known === n.key))?.key ?? part.sounds[0][0];
    return { key, steps: Array.from({ length: MAX_BARS * STEPS_PER_BAR }, (_, step) => on.has(step % (bars * STEPS_PER_BAR))) };
  });
  return { rhythm: { bars, rows }, cut: last >= MAX_BARS * STEPS_PER_BAR };
}

export function drumMidi(pattern: DrumPattern, bpm: number) {
  const notes = pattern.rows.flatMap((row) => hitSteps(row, pattern, loopSteps(pattern)).map((step) => ({ midi: row.key, step, steps: 1, velocity: 100 })));
  return toMidiFile([{ channel: DRUM_CHANNEL, notes }], bpm, { tonic: 0, mode: "major" });
}

export const withRhythm = (pattern: DrumPattern, rhythm: Rhythm): DrumPattern => ({
  bars: rhythm.bars,
  rows: pattern.rows.map((row, i) => {
    const { key, steps } = rhythm.rows[i];
    return { ...row, steps, key: steps.some(Boolean) ? key : row.key };
  }),
});

export const isRhythm = (rhythm: Rhythm) => rhythm.rows.length === PARTS.length && rhythm.rows.every((r) => r.steps.length === MAX_BARS * STEPS_PER_BAR);
