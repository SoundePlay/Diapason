import { HOP, HUM_RATE, type Frame } from "./track";

export interface HummedNote {
  start: number;
  end: number;
  midi: number;
  velocity: number;
}

const MIN_SECONDS = 0.08;
const TRANSITION_SECONDS = 0.12;
const TOUCH_SECONDS = 0.03;
const OCTAVE = 12;
const GAP_FRAMES = 3;
const JUMP = 0.75;
const LOOK_AHEAD = 10;
const ONSET_RISE = 2;
const ONSET_BACK = 5;
const HALF_HOP = HOP / HUM_RATE / 2;

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

function smooth(frames: Frame[]) {
  return frames.map((f, i) => {
    if (f.midi === null) return null;
    const near = frames.slice(Math.max(0, i - 2), i + 3).flatMap((g) => (g.midi === null ? [] : [g.midi]));
    return median(near);
  });
}

export function tuningOf(pitches: (number | null)[]) {
  let sin = 0;
  let cos = 0;
  for (const p of pitches) {
    if (p === null) continue;
    sin += Math.sin(2 * Math.PI * p);
    cos += Math.cos(2 * Math.PI * p);
  }
  return Math.atan2(sin, cos) / (2 * Math.PI);
}

function reattacks(frames: Frame[], run: number[], i: number) {
  if (run.length <= ONSET_BACK) return false;
  const level = (k: number) => frames[k].rms;
  const peak = run.reduce((best, k) => (level(k) > level(best) ? k : best));
  const dip = run.slice(-ONSET_BACK).reduce((low, k) => (level(k) < level(low) ? k : low));
  return dip > peak && level(i) > ONSET_RISE * level(dip) && level(peak) > ONSET_RISE * level(dip);
}

function jumps(pitch: (number | null)[], i: number, center: number) {
  const ahead = pitch.slice(i, i + LOOK_AHEAD);
  if (ahead.length < LOOK_AHEAD || ahead.some((p) => p === null)) return false;
  const side = Math.sign(ahead[0]! - center);
  return ahead.every((p) => Math.abs(p! - center) > JUMP && Math.sign(p! - center) === side);
}

function segment(frames: Frame[], pitch: (number | null)[]) {
  const runs: number[][] = [];
  let run: number[] = [];
  let gap = 0;
  const close = () => {
    if (run.length) runs.push(run);
    run = [];
  };
  pitch.forEach((p, i) => {
    if (p === null) {
      if (++gap >= GAP_FRAMES) close();
      return;
    }
    gap = 0;
    const center = run.length ? median(run.map((k) => pitch[k]!)) : p;
    if (reattacks(frames, run, i)) close();
    else if (run.length && jumps(pitch, i, center)) close();
    run.push(i);
  });
  close();
  return runs;
}

function dropTransitions(notes: HummedNote[]) {
  const touches = (a?: HummedNote, b?: HummedNote) => !!a && !!b && b.start - a.end < TOUCH_SECONDS;
  return notes.filter((n, i) => n.end - n.start >= TRANSITION_SECONDS || !(touches(notes[i - 1], n) || touches(n, notes[i + 1])));
}

function foldOctaves(notes: HummedNote[]) {
  if (!notes.length) return notes;
  const center = median(notes.map((n) => n.midi));
  return notes.map((n) => {
    let midi = n.midi;
    while (midi < center - OCTAVE) midi += OCTAVE;
    while (midi > center + OCTAVE) midi -= OCTAVE;
    return { ...n, midi };
  });
}

export function transcribeNotes(frames: Frame[]) {
  const raw = smooth(frames);
  const tuning = tuningOf(raw);
  const pitch = raw.map((p) => (p === null ? null : p - tuning));
  const runs = segment(frames, pitch).filter((run) => frames[run[run.length - 1]].time - frames[run[0]].time + 2 * HALF_HOP >= MIN_SECONDS);
  const loudest = Math.max(1e-9, ...runs.flatMap((run) => run.map((k) => frames[k].rms)));
  const notes: HummedNote[] = runs.map((run) => ({
    start: frames[run[0]].time - HALF_HOP,
    end: frames[run[run.length - 1]].time + HALF_HOP,
    midi: Math.round(median(run.map((k) => pitch[k]!))),
    velocity: Math.round(40 + 80 * Math.sqrt(Math.max(...run.map((k) => frames[k].rms)) / loudest)),
  }));
  return { notes: foldOctaves(dropTransitions(notes)), tuningCents: Math.round(tuning * 100) };
}
