const PINK_NOISE_DURATION_SEC = 4;

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;
  private musicBufferCache = new Map<string, AudioBuffer>();

  async ensureContext(): Promise<AudioContext> {
    if (!this.ctx) {
      this.ctx = new AudioContext({ latencyHint: "playback", sampleRate: 48000 });
    }
    await loadGateWorklet(this.ctx);
    if (this.ctx.state === "suspended") {
      await this.ctx.resume();
    }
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
    const ctx = this.context;
    const length = Math.floor(ctx.sampleRate * PINK_NOISE_DURATION_SEC);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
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

    this.pinkNoiseBuffer = buffer;
    return buffer;
  }

  async loadMusicBuffer(url: string): Promise<AudioBuffer> {
    const cached = this.musicBufferCache.get(url);
    if (cached) return cached;
    const ctx = this.context;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`failed to fetch ${url}: HTTP ${res.status}`);
    const arrayBuffer = await res.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arrayBuffer);
    this.musicBufferCache.set(url, decoded);
    return decoded;
  }
}

export interface FilterParams {
  type: BiquadFilterType;
  frequencyHz: number;
  gainDb: number;
  q: number;
}

export class FilteredVoice {
  private source: AudioBufferSourceNode;
  private filter: BiquadFilterNode;
  private gain: GainNode;
  private started = false;

  constructor(
    private ctx: AudioContext,
    buffer: AudioBuffer,
    initial: FilterParams,
    outputGain = 0.8,
  ) {
    this.source = ctx.createBufferSource();
    this.source.buffer = buffer;
    this.source.loop = true;

    this.filter = ctx.createBiquadFilter();
    this.filter.type = initial.type;
    this.filter.frequency.value = initial.frequencyHz;
    this.filter.gain.value = initial.gainDb;
    this.filter.Q.value = initial.q;

    this.gain = ctx.createGain();
    this.gain.gain.value = outputGain;

    this.source.connect(this.filter).connect(this.gain).connect(ctx.destination);
  }

  start() {
    if (this.started) return;
    this.source.start();
    this.started = true;
  }

  setFilter(params: Partial<FilterParams>) {
    const now = this.ctx.currentTime;
    const rampTime = now + 0.015;
    if (params.type) this.filter.type = params.type;
    if (params.frequencyHz !== undefined) {
      this.filter.frequency.linearRampToValueAtTime(params.frequencyHz, rampTime);
    }
    if (params.gainDb !== undefined) {
      this.filter.gain.linearRampToValueAtTime(params.gainDb, rampTime);
    }
    if (params.q !== undefined) {
      this.filter.Q.linearRampToValueAtTime(params.q, rampTime);
    }
  }

  setMuted(muted: boolean) {
    const now = this.ctx.currentTime;
    this.gain.gain.linearRampToValueAtTime(muted ? 0 : 0.8, now + 0.03);
  }

  stop() {
    if (!this.started) return;
    try {
      this.source.stop();
    } catch {
    }
    this.source.disconnect();
    this.filter.disconnect();
    this.gain.disconnect();
    this.started = false;
  }
}

export interface CompressorParams {
  thresholdDb: number;
  ratio: number;
  attackSec: number;
  releaseSec: number;
  knee?: number;
}

export class CompressedVoice {
  private source: AudioBufferSourceNode;
  private compressor: DynamicsCompressorNode;
  private gain: GainNode;
  private started = false;

  constructor(
    private ctx: AudioContext,
    buffer: AudioBuffer,
    initial: CompressorParams,
    outputGain = 0.8,
  ) {
    this.source = ctx.createBufferSource();
    this.source.buffer = buffer;
    this.source.loop = true;

    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = initial.thresholdDb;
    this.compressor.ratio.value = initial.ratio;
    this.compressor.attack.value = initial.attackSec;
    this.compressor.release.value = initial.releaseSec;
    this.compressor.knee.value = initial.knee ?? 6;

    this.gain = ctx.createGain();
    this.gain.gain.value = outputGain;

    this.source.connect(this.compressor).connect(this.gain).connect(ctx.destination);
  }

  start() {
    if (this.started) return;
    this.source.start();
    this.started = true;
  }

  setParams(params: Partial<CompressorParams>) {
    const now = this.ctx.currentTime;
    const rampTime = now + 0.02;
    if (params.thresholdDb !== undefined) {
      this.compressor.threshold.linearRampToValueAtTime(params.thresholdDb, rampTime);
    }
    if (params.ratio !== undefined) {
      this.compressor.ratio.linearRampToValueAtTime(params.ratio, rampTime);
    }
    if (params.attackSec !== undefined) {
      this.compressor.attack.linearRampToValueAtTime(params.attackSec, rampTime);
    }
    if (params.releaseSec !== undefined) {
      this.compressor.release.linearRampToValueAtTime(params.releaseSec, rampTime);
    }
  }

  get reductionDb(): number {
    return this.compressor.reduction;
  }

  stop() {
    if (!this.started) return;
    try {
      this.source.stop();
    } catch {
    }
    this.source.disconnect();
    this.compressor.disconnect();
    this.gain.disconnect();
    this.started = false;
  }
}

export interface GateParams {
  thresholdDb: number;
  attackSec: number;
  holdSec: number;
  releaseSec: number;
  rangeDb?: number;
}

export interface Gate {
  node: AudioNode;
  set(params: Partial<GateParams>): void;
  readonly openness: number;
}

const GATE_WORKLET = `
const DB = Math.LN10 / 20;
registerProcessor("diapason-gate", class extends AudioWorkletProcessor {
  constructor(opts) {
    super();
    this.p = opts.processorOptions;
    this.env = 0; this.hold = 0; this.blocks = 0;
    this.port.onmessage = (e) => Object.assign(this.p, e.data);
  }
  process(inputs, outputs) {
    const ins = inputs[0], outs = outputs[0];
    if (!ins.length) return true;
    const key = inputs[1] && inputs[1].length ? inputs[1] : ins;
    const p = this.p;
    const thr = Math.pow(10, p.thresholdDb / 20);
    const floor = Math.pow(10, -(p.rangeDb ?? 80) / 20);
    const att = Math.exp(-1 / (sampleRate * Math.max(p.attackSec, 0.0005)));
    const rel = Math.exp(-1 / (sampleRate * Math.max(p.releaseSec, 0.0005)));
    const hold = p.holdSec * sampleRate, left = key[0], right = key[1], n = ins[0].length;
    let env = this.env, held = this.hold, gain = floor;
    for (let i = 0; i < n; i++) {
      let level = Math.abs(left[i]);
      if (right && Math.abs(right[i]) > level) level = Math.abs(right[i]);
      const above = level > thr;
      if (above) held = hold; else if (held > 0) held--;
      const target = above || held > 0 ? 1 : 0;
      env = target + (env - target) * (target > env ? att : rel);
      if (env < 1e-6) env = 0;
      gain = floor + (1 - floor) * env;
      for (let ch = 0; ch < outs.length; ch++) outs[ch][i] = ins[ch][i] * gain;
    }
    this.env = env; this.hold = held;
    if (++this.blocks % 8 === 0) this.port.postMessage(gain);
    return true;
  }
});

registerProcessor("diapason-comp", class extends AudioWorkletProcessor {
  constructor(opts) {
    super();
    this.p = opts.processorOptions;
    this.ms = 0; this.g = 0; this.gSlow = 0; this.gr = 0; this.blocks = 0;
    this.port.onmessage = (e) => Object.assign(this.p, e.data);
  }
  static gc(x, T, slope, W) {
    const d = x - T;
    if (2 * d < -W) return 0;
    if (W > 0 && 2 * Math.abs(d) <= W) return slope * (d + W / 2) * (d + W / 2) / (2 * W);
    return slope * d;
  }
  process(inputs, outputs) {
    const ins = inputs[0], outs = outputs[0];
    if (!ins.length) return true;
    const p = this.p, n = ins[0].length;
    const key = p.keyed ? inputs[1] || [] : ins;
    const c = (t) => Math.exp(-1 / (sampleRate * Math.max(t, 0.0001)));
    const att = c(p.attackSec), rel = c(p.releaseSec), rms = c(0.015);
    const sAtt = c(0.4), sRel = c(1.5);
    const slope = p.feedback ? -(p.ratio - 1) : 1 / p.ratio - 1;
    const makeup = Math.pow(10, p.makeupDb / 20), mix = p.mix;
    const linRel = p.linearReleaseDbPerSec / sampleRate;
    const quiet = Math.pow(10, (p.thresholdDb - p.kneeDb / 2) / 20);
    let g = this.g, gSlow = this.gSlow, ms = this.ms, gr = this.gr, last = NaN, scale = 1;
    for (let i = 0; i < n; i++) {
      let lvl = 0;
      for (let ch = 0; ch < key.length; ch++) lvl = Math.max(lvl, Math.abs(key[ch][i]));
      if (p.rms) { ms = lvl * lvl + (ms - lvl * lvl) * rms; if (ms < 1e-12) ms = 0; lvl = Math.sqrt(ms); }
      let target = 0;
      if (lvl > quiet) target = this.constructor.gc(20 * Math.log10(lvl + 1e-9) + (p.feedback ? g : 0), p.thresholdDb, slope, p.kneeDb);
      if (target < g) g = target + (g - target) * att;
      else if (linRel > 0) g = Math.min(target, g + linRel);
      else g = target + (g - target) * rel;
      if (g > -1e-4) g = 0;
      gr = g;
      if (p.dual) {
        gSlow = target + (gSlow - target) * (target < gSlow ? sAtt : sRel);
        if (gSlow > -1e-4) gSlow = 0;
        gr = Math.min(g, gSlow);
      }
      if (gr !== last) { last = gr; scale = mix * Math.exp(gr * DB) * makeup + 1 - mix; }
      for (let ch = 0; ch < ins.length; ch++) outs[ch][i] = ins[ch][i] * scale;
    }
    this.g = g; this.gSlow = gSlow; this.ms = ms; this.gr = gr;
    if (++this.blocks % 8 === 0) this.port.postMessage(gr);
    return true;
  }
});

registerProcessor("diapason-dyneq", class extends AudioWorkletProcessor {
  constructor(opts) {
    super();
    this.p = opts.processorOptions;
    this.g = 0; this.blocks = 0;
    this.port.onmessage = (e) => Object.assign(this.p, e.data);
  }
  process(inputs, outputs) {
    const ins = inputs[0], out = outputs[0][0];
    if (!ins.length) return true;
    const p = this.p;
    const att = Math.exp(-1 / (sampleRate * 0.005)), rel = Math.exp(-1 / (sampleRate * 0.08));
    const quiet = Math.pow(10, p.thresholdDb / 20);
    let g = this.g;
    for (let i = 0; i < out.length; i++) {
      let peak = 0;
      for (let ch = 0; ch < ins.length; ch++) peak = Math.max(peak, Math.abs(ins[ch][i]));
      const target = peak > quiet ? -Math.min(p.rangeDb, Math.max(0, (20 * Math.log10(peak + 1e-9) - p.thresholdDb) * 0.75)) : 0;
      g = target + (g - target) * (target < g ? att : rel);
      if (g > -1e-4) g = 0;
      out[i] = g;
    }
    this.g = g;
    if (++this.blocks % 8 === 0) this.port.postMessage(g);
    return true;
  }
});

const smooth = (sec) => (sec ? Math.exp(-1 / (sampleRate * Math.max(sec, 0.0001))) : 0);
const follow = (env, x, att, rel) => x + (env - x) * (x > env ? att : rel);
const FULL = Math.pow(10, 9 / 20);
const part = (a, b) => (a <= b ? 0 : a >= b * FULL ? 1 : (20 * Math.log10(a / b)) / 9);

registerProcessor("diapason-duck", class extends AudioWorkletProcessor {
  constructor(opts) {
    super();
    this.p = opts.processorOptions;
    this.env = 0; this.g = 0; this.blocks = 0;
    this.port.onmessage = (e) => Object.assign(this.p, e.data);
  }
  process(inputs, outputs) {
    const ins = inputs[0], outs = outputs[0], key = inputs[1] || [];
    if (!ins.length) return true;
    const p = this.p, thr = Math.pow(10, p.thresholdDb / 20);
    const att = smooth(p.attackSec), rel = smooth(p.releaseSec), da = smooth(0.005), dr = smooth(0.05);
    let env = this.env, g = this.g, last = NaN, gain = 1;
    for (let i = 0; i < ins[0].length; i++) {
      let peak = 0;
      for (let ch = 0; ch < key.length; ch++) peak = Math.max(peak, Math.abs(key[ch][i]));
      env = follow(env, peak, da, dr);
      if (env < 1e-6) env = 0;
      const target = p.keyed && env > thr ? -p.depthDb : 0;
      g = target + (g - target) * (target < g ? att : rel);
      if (g > -1e-4) g = 0;
      if (g !== last) { last = g; gain = Math.exp(g * DB); }
      for (let ch = 0; ch < ins.length; ch++) outs[ch][i] = ins[ch][i] * gain;
    }
    this.env = env; this.g = g;
    if (++this.blocks % 8 === 0) this.port.postMessage(g);
    return true;
  }
});

registerProcessor("diapason-trans", class extends AudioWorkletProcessor {
  constructor(opts) {
    super();
    this.p = opts.processorOptions;
    this.fast = 0; this.slow = 0; this.short = 0; this.long = 0; this.ga = 0; this.gs = 0;
    this.port.onmessage = (e) => Object.assign(this.p, e.data);
  }
  process(inputs, outputs) {
    const ins = inputs[0], outs = outputs[0];
    if (!ins.length) return true;
    const p = this.p;
    const a1 = smooth(0.001), a2 = smooth(0.02), r = smooth(0.08), rs = smooth(0.05), rl = smooth(0.4), ramp = smooth(0.002);
    let { fast, slow, short, long, ga, gs } = this, last = NaN, gain = 1;
    for (let i = 0; i < ins[0].length; i++) {
      let peak = 0;
      for (let ch = 0; ch < ins.length; ch++) peak = Math.max(peak, Math.abs(ins[ch][i]));
      fast = follow(fast, peak, a1, r);
      slow = follow(slow, fast, a2, 0);
      short = follow(short, peak, 0, rs);
      long = follow(long, short, 0, rl);
      const boost = p.attack ? p.attack * 12 * part(fast + 1e-6, slow + 1e-6) : 0;
      const tail = p.sustain ? p.sustain * 12 * part(long + 1e-6, short + 1e-6) : 0;
      ga = boost + (ga - boost) * ramp;
      gs = Math.abs(tail) < Math.abs(gs) ? tail : tail + (gs - tail) * ramp;
      if (Math.abs(ga) < 1e-4) ga = 0;
      if (Math.abs(gs) < 1e-4) gs = 0;
      if (ga + gs !== last) { last = ga + gs; gain = Math.exp(last * DB); }
      for (let ch = 0; ch < ins.length; ch++) outs[ch][i] = ins[ch][i] * gain;
    }
    if (fast < 1e-9) fast = slow = 0;
    if (long < 1e-9) short = long = 0;
    Object.assign(this, { fast, slow, short, long, ga, gs });
    return true;
  }
});`;

const gateModuleLoaded = new WeakMap<BaseAudioContext, Promise<void>>();

export function loadGateWorklet(ctx: BaseAudioContext): Promise<void> {
  let p = gateModuleLoaded.get(ctx);
  if (!p) {
    const url = URL.createObjectURL(new Blob([GATE_WORKLET], { type: "text/javascript" }));
    p = ctx.audioWorklet.addModule(url).finally(() => URL.revokeObjectURL(url));
    gateModuleLoaded.set(ctx, p);
  }
  return p;
}

export function createGate(ctx: BaseAudioContext, initial: GateParams, channels = 1): Gate {
  const node = new AudioWorkletNode(ctx, "diapason-gate", {
    numberOfInputs: 2,
    numberOfOutputs: 1,
    outputChannelCount: [channels],
    channelCount: channels,
    channelCountMode: "explicit",
    processorOptions: { ...initial },
  });
  let openness = 0;
  node.port.onmessage = (e) => (openness = e.data);
  return {
    node,
    set: (params) => node.port.postMessage(params),
    get openness() {
      return openness;
    },
  };
}

export class GatedVoice {
  private source: AudioBufferSourceNode;
  private gate: Gate;
  private gain: GainNode;
  private started = false;

  constructor(ctx: AudioContext, buffer: AudioBuffer, initial: GateParams, outputGain = 0.8) {
    this.source = ctx.createBufferSource();
    this.source.buffer = buffer;
    this.source.loop = true;
    this.gate = createGate(ctx, initial);
    this.gain = ctx.createGain();
    this.gain.gain.value = outputGain;
    this.source.connect(this.gate.node).connect(this.gain).connect(ctx.destination);
  }

  start() {
    if (this.started) return;
    this.source.start();
    this.started = true;
  }

  setParams(params: Partial<GateParams>) {
    this.gate.set(params);
  }

  stop() {
    if (!this.started) return;
    try {
      this.source.stop();
    } catch {
    }
    this.source.disconnect();
    this.gate.node.disconnect();
    this.gain.disconnect();
    this.started = false;
  }
}

export class MultiBandVoice {
  private source: AudioBufferSourceNode;
  private bands: BiquadFilterNode[];
  private gain: GainNode;
  private started = false;

  constructor(
    private ctx: AudioContext,
    buffer: AudioBuffer,
    bandFrequenciesHz: number[],
    initialGainsDb: number[],
    outputGain = 0.8,
  ) {
    this.source = ctx.createBufferSource();
    this.source.buffer = buffer;
    this.source.loop = true;

    this.bands = bandFrequenciesHz.map((freq, i) => {
      const node = ctx.createBiquadFilter();
      node.type = "peaking";
      node.frequency.value = freq;
      node.Q.value = 1.0;
      node.gain.value = initialGainsDb[i] ?? 0;
      return node;
    });

    this.gain = ctx.createGain();
    this.gain.gain.value = outputGain;

    let chain: AudioNode = this.source;
    for (const band of this.bands) {
      chain = chain.connect(band);
    }
    chain.connect(this.gain).connect(ctx.destination);
  }

  start() {
    if (this.started) return;
    this.source.start();
    this.started = true;
  }

  setBandGain(index: number, gainDb: number) {
    const band = this.bands[index];
    if (!band) return;
    band.gain.linearRampToValueAtTime(gainDb, this.ctx.currentTime + 0.015);
  }

  stop() {
    if (!this.started) return;
    try {
      this.source.stop();
    } catch {
    }
    this.source.disconnect();
    this.bands.forEach((b) => b.disconnect());
    this.gain.disconnect();
    this.started = false;
  }
}

export type DrumPart = "kick" | "snare" | "hihat";

export async function renderDrumLoopBuffer(
  bpm: number,
  { bars = 2, parts = ["kick", "snare", "hihat"] as DrumPart[] } = {},
): Promise<AudioBuffer> {
  const sampleRate = 44100;
  const beatsPerBar = 4;
  const secPerBeat = 60 / bpm;
  const totalSec = secPerBeat * beatsPerBar * bars;
  const offline = new OfflineAudioContext(1, Math.ceil(sampleRate * totalSec), sampleRate);

  function kickAt(t: number) {
    const osc = offline.createOscillator();
    const gain = offline.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    gain.gain.setValueAtTime(1, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    osc.connect(gain).connect(offline.destination);
    osc.start(t);
    osc.stop(t + 0.3);
  }

  function noiseBurst(t: number, durationSec: number, filterType: BiquadFilterType, freq: number, peakGain: number) {
    const length = Math.floor(sampleRate * durationSec);
    const buffer = offline.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;

    const src = offline.createBufferSource();
    src.buffer = buffer;
    const filter = offline.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = freq;
    const gain = offline.createGain();
    gain.gain.setValueAtTime(peakGain, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + durationSec);

    src.connect(filter).connect(gain).connect(offline.destination);
    src.start(t);
  }

  const snareAt = (t: number) => noiseBurst(t, 0.15, "bandpass", 1800, 0.8);
  const hihatAt = (t: number) => noiseBurst(t, 0.05, "highpass", 8000, 0.35);

  for (let bar = 0; bar < bars; bar++) {
    for (let beat = 0; beat < beatsPerBar; beat++) {
      const beatTime = (bar * beatsPerBar + beat) * secPerBeat;
      if (parts.includes("kick") && (beat === 0 || beat === 2)) kickAt(beatTime);
      if (parts.includes("snare") && (beat === 1 || beat === 3)) snareAt(beatTime);
      if (parts.includes("hihat")) {
        hihatAt(beatTime);
        hihatAt(beatTime + secPerBeat / 2);
      }
    }
  }

  return offline.startRendering();
}

export class InsertVoice {
  private source: AudioBufferSourceNode;
  private gain: GainNode;
  private started = false;

  constructor(ctx: AudioContext, buffer: AudioBuffer, private insert: AudioNode, outputGain = 0.8) {
    this.source = ctx.createBufferSource();
    this.source.buffer = buffer;
    this.source.loop = true;
    this.gain = ctx.createGain();
    this.gain.gain.value = outputGain;
    this.source.connect(insert).connect(this.gain).connect(ctx.destination);
  }

  start() {
    if (this.started) return;
    this.source.start();
    this.started = true;
  }

  stop() {
    if (!this.started) return;
    try {
      this.source.stop();
    } catch {
    }
    this.source.disconnect();
    this.insert.disconnect();
    this.gain.disconnect();
    this.started = false;
  }
}

export function createDistortion(ctx: AudioContext, amount: number): WaveShaperNode {
  const shaper = ctx.createWaveShaper();
  const n = 2048;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = ((1 + amount) * x) / (1 + amount * Math.abs(x));
  }
  shaper.curve = curve;
  shaper.oversample = "4x";
  return shaper;
}

export function createReverb(ctx: AudioContext, decaySec: number, wet: number): ConvolverNode {
  const length = Math.floor(ctx.sampleRate * decaySec);
  const ir = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = ir.getChannelData(0);
  for (let i = 1; i < length; i++) {
    data[i] = (Math.random() * 2 - 1) * wet * 0.1 * Math.exp((-6.9 * i) / length);
  }
  data[0] = 1;
  const convolver = ctx.createConvolver();
  convolver.normalize = false;
  convolver.buffer = ir;
  return convolver;
}

export const FREQ_MIN_HZ = 20;
export const FREQ_MAX_HZ = 20000;

export function sliderPositionToFreq(position01: number): number {
  const logMin = Math.log2(FREQ_MIN_HZ);
  const logMax = Math.log2(FREQ_MAX_HZ);
  return Math.pow(2, logMin + position01 * (logMax - logMin));
}

export function freqToSliderPosition(freqHz: number): number {
  const logMin = Math.log2(FREQ_MIN_HZ);
  const logMax = Math.log2(FREQ_MAX_HZ);
  const clamped = Math.min(Math.max(freqHz, FREQ_MIN_HZ), FREQ_MAX_HZ);
  return (Math.log2(clamped) - logMin) / (logMax - logMin);
}

export function formatFreq(freqHz: number): string {
  if (freqHz >= 1000) return `${(freqHz / 1000).toFixed(freqHz >= 10000 ? 1 : 2)} kHz`;
  return `${Math.round(freqHz)} Hz`;
}
