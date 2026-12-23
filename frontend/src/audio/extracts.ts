import { renderTracks } from "./tracks";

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

const SR = 44100;
let stems: Promise<AudioBuffer[]> | null = null;

export async function renderExtract(p: ExtractParams): Promise<AudioBuffer> {
  return normalize(p.synth === "tracks" ? await mixStems(p.tracks, p.focus) : await sing(p));
}

async function mixStems(tracks: Stem[], focus?: Stem) {
  const bufs = await (stems ??= renderTracks());
  const out = new AudioBuffer({ length: bufs[0].length, sampleRate: SR });
  const d = out.getChannelData(0);
  for (const name of tracks) {
    const src = bufs[STEMS.indexOf(name)].getChannelData(0);
    const k = name === focus ? 2.8 : 1;
    for (let i = 0; i < d.length; i++) d[i] += src[i] * k;
  }
  return out;
}

const FORMANTS = {
  male: { a: [730, 1090, 2440], o: [570, 840, 2410], e: [530, 1840, 2480] },
  female: { a: [850, 1220, 2810], o: [590, 920, 2710], e: [610, 2330, 2990] },
};
const NOTE_SEC = 0.6;

async function sing({ voice, vowel, notes }: Extract<ExtractParams, { synth: "voice" }>) {
  const dur = notes.length * NOTE_SEC + 0.3;
  const ctx = new OfflineAudioContext(1, Math.ceil(dur * SR), SR);
  const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

  const osc = ctx.createOscillator();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(hz(notes[0]), 0);
  notes.forEach((m, i) => osc.frequency.setTargetAtTime(hz(m), i * NOTE_SEC, 0.02));
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 5.5;
  const depth = ctx.createGain();
  depth.gain.value = 30;
  lfo.connect(depth).connect(osc.detune);

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0, 0);
  amp.gain.linearRampToValueAtTime(1, 0.08);
  amp.gain.setValueAtTime(1, dur - 0.3);
  amp.gain.linearRampToValueAtTime(0, dur - 0.05);
  amp.connect(ctx.destination);

  const f = FORMANTS[VOICE[voice].female ? "female" : "male"][vowel];
  [1, 0.5, 0.25].forEach((level, i) => {
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = f[i];
    bp.Q.value = f[i] / (80 + 40 * i);
    const g = ctx.createGain();
    g.gain.value = level;
    osc.connect(bp).connect(g).connect(amp);
  });
  osc.start();
  lfo.start();
  return ctx.startRendering();
}

function normalize(buf: AudioBuffer, peakDb = -3) {
  const d = buf.getChannelData(0);
  let peak = 0;
  for (const v of d) peak = Math.max(peak, Math.abs(v));
  const k = Math.pow(10, peakDb / 20) / (peak || 1);
  for (let i = 0; i < d.length; i++) d[i] *= k;
  return buf;
}
