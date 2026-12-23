// Thin, dependency-free wrapper around the Web Audio API. Deliberately not
// a React hook — hooks in useAudioEngine.ts adapt this to component
// lifecycles. Kept framework-agnostic so it's reusable by modules 5, 6 and 7
// (anything that needs pink noise, a synthesized drum loop, live
// BiquadFilterNode control, or a DynamicsCompressorNode).

const PINK_NOISE_DURATION_SEC = 4;

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;
  private musicBufferCache = new Map<string, AudioBuffer>();

  /** Must be called from a user gesture handler (click/tap) — browsers
   * suspend AudioContext until one occurs. Safe to call repeatedly. */
  async ensureContext(): Promise<AudioContext> {
    if (!this.ctx) {
      // "playback": bigger buffers, so a loaded desk doesn't crackle.
      // 48 kHz even on a 96 kHz sound card, which would double the work.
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

  /** Paul Kellet's refined pink noise algorithm, rendered once into a
   * looping buffer so playback is cheap (no per-sample JS callback). */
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
      data[i] = pink * 0.11; // scale down, raw sum can clip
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

/** A single filtered, looping voice: source -> BiquadFilterNode -> gain ->
 * destination. `setFilter` can be called continuously (e.g. while dragging
 * a slider) — BiquadFilterNode params are audio-rate automatable so
 * updates are click-free. */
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

  /** Update filter params live, ramped over ~15ms to avoid zipper noise. */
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
      // already stopped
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

/** A looping voice run through a DynamicsCompressorNode, for module 7. */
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

  /** Instantaneous gain reduction in dB, useful for a live meter. */
  get reductionDb(): number {
    return this.compressor.reduction;
  }

  stop() {
    if (!this.started) return;
    try {
      this.source.stop();
    } catch {
      // already stopped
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
  /** How far a closed gate attenuates (dB); 80 = fully shut. */
  rangeDb?: number;
}

export interface Gate {
  node: AudioNode;
  set(params: Partial<GateParams>): void;
  /** Current gate gain, from the range floor (closed) to 1 (open), for a meter. */
  readonly openness: number;
}

// Noise gate (threshold/attack/hold/release) as an AudioWorklet: no native
// GateNode exists, and a worklet adds no latency (a ScriptProcessor's ~20 ms
// would flam a gated kick against the other tracks of the mixer).
const GATE_WORKLET = `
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
    // Input 1 is the sidechain key (filtered copy); without it, key = input.
    const key = inputs[1] && inputs[1].length ? inputs[1] : ins;
    const p = this.p;
    const thr = Math.pow(10, p.thresholdDb / 20);
    const floor = Math.pow(10, -(p.rangeDb ?? 80) / 20);
    const att = Math.exp(-1 / (sampleRate * Math.max(p.attackSec, 0.0005)));
    const rel = Math.exp(-1 / (sampleRate * Math.max(p.releaseSec, 0.0005)));
    for (let i = 0; i < ins[0].length; i++) {
      let level = 0;
      for (let ch = 0; ch < key.length; ch++) level = Math.max(level, Math.abs(key[ch][i]));
      const above = level > thr;
      if (above) this.hold = p.holdSec * sampleRate; else if (this.hold > 0) this.hold--;
      const target = above || this.hold > 0 ? 1 : 0;
      this.env = target + (this.env - target) * (target > this.env ? att : rel);
      const gain = floor + (1 - floor) * this.env;
      for (let ch = 0; ch < outs.length; ch++) outs[ch][i] = ins[ch][i] * gain;
    }
    if (++this.blocks % 8 === 0) this.port.postMessage(floor + (1 - floor) * this.env);
    return true;
  }
});

// Compressor with switchable detector and ballistics, so one processor can
// play the console's compressor models (see compModel in ChannelStrip.ts).
// Gain computer: soft knee in dB (Giannoulis et al. 2012). Stereo-linked.
registerProcessor("diapason-comp", class extends AudioWorkletProcessor {
  constructor(opts) {
    super();
    this.p = opts.processorOptions;
    this.ms = 0; this.g = 0; this.gSlow = 0; this.blocks = 0;
    this.port.onmessage = (e) => Object.assign(this.p, e.data);
  }
  // slope = gain change per dB over the threshold.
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
    const c = (t) => Math.exp(-1 / (sampleRate * Math.max(t, 0.0001)));
    const att = c(p.attackSec), rel = c(p.releaseSec), rms = c(0.015);
    const sAtt = c(0.4), sRel = c(1.5);
    // Feed-forward: slope 1/R − 1. Feedback (the detector hears the output,
    // x + g): g = s·(d + g) gives the static ratio R for s = −(R − 1).
    const slope = p.feedback ? -(p.ratio - 1) : 1 / p.ratio - 1;
    const makeup = Math.pow(10, p.makeupDb / 20), mix = p.mix;
    const linRel = p.linearReleaseDbPerSec / sampleRate;
    for (let i = 0; i < n; i++) {
      let peak = 0;
      for (let ch = 0; ch < ins.length; ch++) peak = Math.max(peak, Math.abs(ins[ch][i]));
      let lvl = peak;
      if (p.rms) { this.ms = peak * peak + (this.ms - peak * peak) * rms; lvl = Math.sqrt(this.ms); }
      let x = 20 * Math.log10(lvl + 1e-9);
      if (p.feedback) x += this.g;
      const target = this.constructor.gc(x, p.thresholdDb, slope, p.kneeDb);
      if (target < this.g) this.g = target + (this.g - target) * att;
      else if (linRel > 0) this.g = Math.min(target, this.g + linRel);
      else this.g = target + (this.g - target) * rel;
      let g = this.g;
      if (p.dual) {
        // Slow second envelope: long compression charges it, so recovery
        // after a sustained passage is slow (opto cell / auto release).
        this.gSlow = target + (this.gSlow - target) * (target < this.gSlow ? sAtt : sRel);
        g = Math.min(g, this.gSlow);
      }
      const wet = Math.pow(10, g / 20) * makeup;
      for (let ch = 0; ch < ins.length; ch++) outs[ch][i] = ins[ch][i] * (mix * wet + 1 - mix);
      this.gr = g;
    }
    if (++this.blocks % 8 === 0) this.port.postMessage(this.gr);
    return true;
  }
});

// Dynamic EQ band detector: input = the band (band-passed signal), output =
// the gain in dB to add to that band's peaking filter (0 down to −range).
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
    for (let i = 0; i < out.length; i++) {
      let peak = 0;
      for (let ch = 0; ch < ins.length; ch++) peak = Math.max(peak, Math.abs(ins[ch][i]));
      const over = 20 * Math.log10(peak + 1e-9) - p.thresholdDb;
      const target = -Math.min(p.rangeDb, Math.max(0, over * 0.75)); // 4:1 above threshold
      this.g = target + (this.g - target) * (target < this.g ? att : rel);
      out[i] = this.g;
    }
    if (++this.blocks % 8 === 0) this.port.postMessage(this.g);
    return true;
  }
});`;

const gateModuleLoaded = new WeakMap<BaseAudioContext, Promise<void>>();

/** Registers the gate processor on `ctx`. Called by AudioEngine.ensureContext,
 * so every caller that awaited it can use createGate synchronously. */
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

/** A looping voice run through a noise gate, for the gate-match module. */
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
      // already stopped
    }
    this.source.disconnect();
    this.gate.node.disconnect();
    this.gain.disconnect();
    this.started = false;
  }
}

/** Multi-band voice: source -> N chained BiquadFilterNode (peaking) ->
 * gain -> destination. Used by module 6 (drum EQ matching), where the
 * student adjusts several fixed-frequency bands independently. */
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
      // already stopped
    }
    this.source.disconnect();
    this.bands.forEach((b) => b.disconnect());
    this.gain.disconnect();
    this.started = false;
  }
}

/**
 * Synthesizes a short (2-bar) drum loop — kick, snare, closed hihat —
 * entirely in Web Audio API (oscillators + filtered noise bursts), so
 * modules 6 and 7 need no sample bank. Rendered once via OfflineAudioContext
 * into a reusable AudioBuffer.
 */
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

/** A looping voice through one arbitrary insert node (a plain GainNode for a
 * dry signal, a WaveShaper, a Convolver…), for module 9's before/after. */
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
      // already stopped
    }
    this.source.disconnect();
    this.insert.disconnect();
    this.gain.disconnect();
    this.started = false;
  }
}

/** Soft-clip saturation; `amount` ~1 (subtle) .. 50+ (fuzz). */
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

/** Reverb from a synthesized impulse response: a unit impulse at t=0 (the dry
 * signal) plus an exponentially decaying noise tail (−60 dB at decaySec), so
 * one ConvolverNode carries both dry and wet. No IR file needed. */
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

/** log-scale <-> linear slider position helpers, 20 Hz .. 20 kHz. */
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
