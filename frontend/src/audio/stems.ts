import { renderDrumLoopBuffer, type DrumPart } from "./drums";
import { normalizePeak } from "./levels";

export const TRACK_BPM = 100;
const BARS = 4;
const SR = 44100;
const BEAT = 60 / TRACK_BPM;
const LEN = Math.ceil(SR * BEAT * 4 * BARS);
export const TRACK_SECONDS = LEN / SR;
export const TRACK_NAMES = ["Kick", "Snare", "Hi-hat", "Basse", "Claviers", "Lead"];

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
type Sound = { wave: OscillatorType; cutoffHz: number; attack: number; release: number };

const bassLine = (): Note[] => BASS_ROOTS.flatMap((midi, bar) => [0, 1.5, 2, 3].map((b) => ({ at: bar * 4 + b, midi, dur: b === 0 ? 1.5 : 0.5 })));
const chordLine = (): Note[] => CHORDS.flatMap((chord, bar) => chord.map((midi) => ({ at: bar * 4, midi, dur: 4 })));
const leadLine = (): Note[] => MELODY.map(([at, midi, dur]) => ({ at, midi, dur }));

function scheduleNote(ctx: BaseAudioContext, output: AudioNode, note: Note, { wave, attack, release }: Sound) {
  const t = note.at * BEAT;
  const end = t + note.dur * BEAT;
  const osc = ctx.createOscillator();
  osc.type = wave;
  osc.frequency.value = midiHz(note.midi);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(0.3, t + attack);
  gain.gain.setValueAtTime(0.3, Math.max(t + attack, end - release));
  gain.gain.linearRampToValueAtTime(0, end);
  osc.connect(gain).connect(output);
  osc.start(t);
  osc.stop(end);
}

function renderSynth(notes: Note[], sound: Sound): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(1, LEN, SR);
  const lowpass = ctx.createBiquadFilter();
  lowpass.type = "lowpass";
  lowpass.frequency.value = sound.cutoffHz;
  lowpass.connect(ctx.destination);
  for (const note of notes) scheduleNote(ctx, lowpass, note, sound);
  return ctx.startRendering();
}

const renderDrum = (part: DrumPart) => renderDrumLoopBuffer(TRACK_BPM, { bars: BARS, parts: [part] });

export async function renderTracks(): Promise<AudioBuffer[]> {
  const buffers = await Promise.all([
    renderDrum("kick"),
    renderDrum("snare"),
    renderDrum("hihat"),
    renderSynth(bassLine(), { wave: "sawtooth", cutoffHz: 600, attack: 0.005, release: 0.03 }),
    renderSynth(chordLine(), { wave: "triangle", cutoffHz: 3000, attack: 0.05, release: 0.4 }),
    renderSynth(leadLine(), { wave: "square", cutoffHz: 2500, attack: 0.01, release: 0.05 }),
  ]);
  return buffers.map((b) => normalizePeak(b, -12));
}
