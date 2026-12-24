import type { FxType } from "./types";

const CACHE = new Map<string, AudioBuffer>();
const CACHE_SIZE = 12;
const ROOM_REFLECTIONS = [[7, 0.9], [13, 0.7], [19, 0.6], [29, 0.45], [37, 0.35]];

function envelope(type: FxType, t: number, decaySec: number) {
  if (type === "gated") return t < decaySec ? 1 : Math.max(0, 1 - (t - decaySec) / 0.01);
  const decay = Math.exp((-6.9 * t) / decaySec);
  return type === "hall" ? decay * (1 - Math.exp(-t / 0.02)) : decay;
}

function addReflections(data: Float32Array, channel: number, sampleRate: number) {
  for (const [ms, gain] of ROOM_REFLECTIONS) {
    const i = Math.round(((ms + channel * 1.7) / 1000) * sampleRate);
    if (i < data.length) data[i] += channel ? -gain : gain;
  }
}

function fillChannel(data: Float32Array, channel: number, type: FxType, decaySec: number, sampleRate: number) {
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * envelope(type, i / sampleRate, decaySec);
  if (type === "room") addReflections(data, channel, sampleRate);
}

function normalizeEnergy(buffer: AudioBuffer) {
  const channels = [0, 1].map((ch) => buffer.getChannelData(ch));
  let energy = 0;
  for (const data of channels) for (const v of data) energy += v * v;
  const gain = 1 / Math.sqrt(energy / 2 || 1);
  for (const data of channels) for (let i = 0; i < data.length; i++) data[i] *= gain * 0.5;
}

function buildImpulse(ctx: BaseAudioContext, type: FxType, decaySec: number) {
  const { sampleRate } = ctx;
  const seconds = type === "gated" ? decaySec + 0.01 : Math.min(decaySec * 1.2, 6);
  const buffer = ctx.createBuffer(2, Math.ceil(sampleRate * seconds), sampleRate);
  for (let ch = 0; ch < 2; ch++) fillChannel(buffer.getChannelData(ch), ch, type, decaySec, sampleRate);
  normalizeEnergy(buffer);
  return buffer;
}

export function impulse(ctx: BaseAudioContext, type: FxType, decaySec: number): AudioBuffer {
  const key = `${ctx.sampleRate}:${type}:${decaySec.toFixed(2)}`;
  const cached = CACHE.get(key);
  if (cached) return cached;
  const buffer = buildImpulse(ctx, type, decaySec);
  CACHE.set(key, buffer);
  if (CACHE.size > CACHE_SIZE) CACHE.delete(CACHE.keys().next().value!);
  return buffer;
}
