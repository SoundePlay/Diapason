import { loadWorklets } from "./worklets";

const PINK_NOISE_DURATION_SEC = 4;

function fillPinkNoise(data: Float32Array) {
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    const pink = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
    b6 = white * 0.115926;
    data[i] = pink * 0.11;
  }
}

async function fetchAudio(ctx: BaseAudioContext, url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`failed to fetch ${url}: HTTP ${res.status}`);
  return ctx.decodeAudioData(await res.arrayBuffer());
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;
  private musicBufferCache = new Map<string, AudioBuffer>();

  async ensureContext(): Promise<AudioContext> {
    this.ctx ??= new AudioContext({ latencyHint: "playback", sampleRate: 48000 });
    await loadWorklets(this.ctx);
    if (this.ctx.state === "suspended") await this.ctx.resume();
    return this.ctx;
  }

  get context(): AudioContext {
    if (!this.ctx) throw new Error("AudioEngine.ensureContext() was not called yet");
    return this.ctx;
  }

  dispose() {
    void this.ctx?.close();
    this.ctx = null;
    this.pinkNoiseBuffer = null;
    this.musicBufferCache.clear();
  }

  getPinkNoiseBuffer(): AudioBuffer {
    if (this.pinkNoiseBuffer) return this.pinkNoiseBuffer;
    const { sampleRate } = this.context;
    const buffer = this.context.createBuffer(1, Math.floor(sampleRate * PINK_NOISE_DURATION_SEC), sampleRate);
    fillPinkNoise(buffer.getChannelData(0));
    this.pinkNoiseBuffer = buffer;
    return buffer;
  }

  async loadMusicBuffer(url: string): Promise<AudioBuffer> {
    const cached = this.musicBufferCache.get(url);
    if (cached) return cached;
    const decoded = await fetchAudio(this.context, url);
    this.musicBufferCache.set(url, decoded);
    return decoded;
  }
}
