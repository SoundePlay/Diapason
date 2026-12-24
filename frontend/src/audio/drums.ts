export type DrumPart = "kick" | "snare" | "hihat";

const SAMPLE_RATE = 44100;
const BEATS_PER_BAR = 4;
const SNARE = { durationSec: 0.15, type: "bandpass", frequencyHz: 1800, peakGain: 0.8 } as const;
const HIHAT = { durationSec: 0.05, type: "highpass", frequencyHz: 8000, peakGain: 0.35 } as const;

type Burst = { durationSec: number; type: BiquadFilterType; frequencyHz: number; peakGain: number };

function kick(ctx: BaseAudioContext, t: number) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(150, t);
  osc.frequency.exponentialRampToValueAtTime(45, t + 0.12);
  gain.gain.setValueAtTime(1, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.3);
}

function whiteNoise(ctx: BaseAudioContext, durationSec: number) {
  const buffer = ctx.createBuffer(1, Math.floor(SAMPLE_RATE * durationSec), SAMPLE_RATE);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function noiseBurst(ctx: BaseAudioContext, t: number, { durationSec, type, frequencyHz, peakGain }: Burst) {
  const source = ctx.createBufferSource();
  source.buffer = whiteNoise(ctx, durationSec);
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = frequencyHz;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(peakGain, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + durationSec);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(t);
}

function scheduleBeat(ctx: BaseAudioContext, t: number, beat: number, secPerBeat: number, parts: DrumPart[]) {
  if (parts.includes("kick") && beat % 2 === 0) kick(ctx, t);
  if (parts.includes("snare") && beat % 2 === 1) noiseBurst(ctx, t, SNARE);
  if (parts.includes("hihat")) {
    noiseBurst(ctx, t, HIHAT);
    noiseBurst(ctx, t + secPerBeat / 2, HIHAT);
  }
}

export function renderDrumLoopBuffer(bpm: number, { bars = 2, parts = ["kick", "snare", "hihat"] as DrumPart[] } = {}): Promise<AudioBuffer> {
  const secPerBeat = 60 / bpm;
  const ctx = new OfflineAudioContext(1, Math.ceil(SAMPLE_RATE * secPerBeat * BEATS_PER_BAR * bars), SAMPLE_RATE);
  for (let i = 0; i < bars * BEATS_PER_BAR; i++) scheduleBeat(ctx, i * secPerBeat, i % BEATS_PER_BAR, secPerBeat, parts);
  return ctx.startRendering();
}
