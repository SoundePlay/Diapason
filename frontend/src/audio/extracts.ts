import { normalizePeak } from "./levels";
import { renderTracks } from "./stems";

export const STEMS = ["kick", "snare", "hihat", "bass", "keys", "lead"] as const;
export type Stem = (typeof STEMS)[number];
export const STEM_ROLE: Record<Stem, string> = {
  kick: "rhythm",
  snare: "rhythm",
  hihat: "rhythm",
  bass: "bassline",
  keys: "harmony",
  lead: "melody",
};

export type Voice = "soprano" | "alto" | "tenor" | "bass";
export const VOICE: Record<Voice, { lo: number; hi: number; female: boolean }> = {
  soprano: { lo: 67, hi: 81, female: true },
  alto: { lo: 57, hi: 72, female: true },
  tenor: { lo: 50, hi: 67, female: false },
  bass: { lo: 40, hi: 60, female: false },
};

export type ExtractParams =
  | { synth: "tracks"; tracks: Stem[]; focus?: Stem; ask?: Stem }
  | { synth: "voice"; voice: Voice; vowel: "a" | "o" | "e"; notes: number[] };

type Singing = Extract<ExtractParams, { synth: "voice" }>;

const SR = 44100;
const NOTE_SEC = 0.6;
const FORMANTS = {
  male: { a: [730, 1090, 2440], o: [570, 840, 2410], e: [530, 1840, 2480] },
  female: { a: [850, 1220, 2810], o: [590, 920, 2710], e: [610, 2330, 2990] },
};

let stems: Promise<AudioBuffer[]> | null = null;

async function mixStems(tracks: Stem[], focus?: Stem) {
  const buffers = await (stems ??= renderTracks());
  const out = new AudioBuffer({ length: buffers[0].length, sampleRate: SR });
  const data = out.getChannelData(0);
  for (const name of tracks) {
    const source = buffers[STEMS.indexOf(name)].getChannelData(0);
    const gain = name === focus ? 2.8 : 1;
    for (let i = 0; i < data.length; i++) data[i] += source[i] * gain;
  }
  return out;
}

const midiHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

function melodyOscillator(ctx: BaseAudioContext, notes: number[]) {
  const osc = ctx.createOscillator();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(midiHz(notes[0]), 0);
  notes.forEach((m, i) => osc.frequency.setTargetAtTime(midiHz(m), i * NOTE_SEC, 0.02));
  return osc;
}

function vibrato(ctx: BaseAudioContext, target: AudioParam) {
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 5.5;
  const depth = ctx.createGain();
  depth.gain.value = 30;
  lfo.connect(depth).connect(target);
  return lfo;
}

function breathEnvelope(ctx: BaseAudioContext, duration: number) {
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0, 0);
  amp.gain.linearRampToValueAtTime(1, 0.08);
  amp.gain.setValueAtTime(1, duration - 0.3);
  amp.gain.linearRampToValueAtTime(0, duration - 0.05);
  amp.connect(ctx.destination);
  return amp;
}

function connectFormants(ctx: BaseAudioContext, source: AudioNode, output: AudioNode, formants: number[]) {
  [1, 0.5, 0.25].forEach((level, i) => {
    const bandpass = ctx.createBiquadFilter();
    bandpass.type = "bandpass";
    bandpass.frequency.value = formants[i];
    bandpass.Q.value = formants[i] / (80 + 40 * i);
    const gain = ctx.createGain();
    gain.gain.value = level;
    source.connect(bandpass).connect(gain).connect(output);
  });
}

function sing({ voice, vowel, notes }: Singing) {
  const duration = notes.length * NOTE_SEC + 0.3;
  const ctx = new OfflineAudioContext(1, Math.ceil(duration * SR), SR);
  const osc = melodyOscillator(ctx, notes);
  const lfo = vibrato(ctx, osc.detune);
  const formants = FORMANTS[VOICE[voice].female ? "female" : "male"][vowel];
  connectFormants(ctx, osc, breathEnvelope(ctx, duration), formants);
  osc.start();
  lfo.start();
  return ctx.startRendering();
}

export async function renderExtract(p: ExtractParams): Promise<AudioBuffer> {
  return normalizePeak(p.synth === "tracks" ? await mixStems(p.tracks, p.focus) : await sing(p), -3);
}
