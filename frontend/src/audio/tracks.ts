import { renderDrumLoopBuffer } from "./AudioEngine";

export const TRACK_BPM = 100;
const BARS = 4;
const SR = 44100;
const BEAT = 60 / TRACK_BPM;
const LEN = Math.ceil(SR * BEAT * 4 * BARS);
export const TRACK_SECONDS = LEN / SR;

const midiHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

const CHORDS = [
  [57, 60, 64],
  [53, 57, 60],
  [55, 60, 64],
  [55, 59, 62],
];
const BASS_ROOTS = [45, 41, 48, 43];
const MELODY: [number, number, number][] = [
  [0, 69, 1], [1, 72, 0.5], [1.5, 74, 0.5], [2, 76, 1.5], [3.5, 74, 0.5],
  [4, 72, 1], [5, 69, 1], [6, 67, 2],
  [8, 69, 0.5], [8.5, 72, 0.5], [9, 76, 1], [10, 79, 1], [11, 76, 1],
  [12, 74, 1.5], [13.5, 72, 0.5], [14, 74, 1], [15, 69, 1],
];

type Note = { at: number; midi: number; dur: number };

async function renderSynth(
  notes: Note[],
  wave: OscillatorType,
  cutoffHz: number,
  attack: number,
  release: number,
): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(1, LEN, SR);
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = cutoffHz;
  lp.connect(ctx.destination);
  for (const n of notes) {
    const t = n.at * BEAT;
    const end = t + n.dur * BEAT;
    const osc = ctx.createOscillator();
    osc.type = wave;
    osc.frequency.value = midiHz(n.midi);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.3, t + attack);
    g.gain.setValueAtTime(0.3, Math.max(t + attack, end - release));
    g.gain.linearRampToValueAtTime(0, end);
    osc.connect(g).connect(lp);
    osc.start(t);
    osc.stop(end);
  }
  return ctx.startRendering();
}

function normalize(buf: AudioBuffer, peakDb = -12) {
  const d = buf.getChannelData(0);
  let peak = 0;
  for (const v of d) peak = Math.max(peak, Math.abs(v));
  const k = Math.pow(10, peakDb / 20) / (peak || 1);
  for (let i = 0; i < d.length; i++) d[i] *= k;
  return buf;
}

export const TRACK_NAMES = ["Kick", "Snare", "Hi-hat", "Basse", "Claviers", "Lead"];

export async function renderTracks(): Promise<AudioBuffer[]> {
  const drum = (part: "kick" | "snare" | "hihat") => renderDrumLoopBuffer(TRACK_BPM, { bars: BARS, parts: [part] });
  const bass: Note[] = BASS_ROOTS.flatMap((midi, bar) =>
    [0, 1.5, 2, 3].map((b) => ({ at: bar * 4 + b, midi, dur: b === 0 ? 1.5 : 0.5 })),
  );
  const keys: Note[] = CHORDS.flatMap((chord, bar) => chord.map((midi) => ({ at: bar * 4, midi, dur: 4 })));
  const lead: Note[] = MELODY.map(([at, midi, dur]) => ({ at, midi, dur }));
  const bufs = await Promise.all([
    drum("kick"),
    drum("snare"),
    drum("hihat"),
    renderSynth(bass, "sawtooth", 600, 0.005, 0.03),
    renderSynth(keys, "triangle", 3000, 0.05, 0.4),
    renderSynth(lead, "square", 2500, 0.01, 0.05),
  ]);
  return bufs.map((b) => normalize(b));
}
