import { createGate, type Gate, type GateParams } from "./AudioEngine";

export type CompModel = "standard" | "16t" | "opto" | "bus";
export const COMP_MODELS: Record<CompModel, { label: string }> = {
  standard: { label: "Standard" },
  "16t": { label: "16T" },
  opto: { label: "OptTronik" },
  bus: { label: "Bus" },
};
export const BUS_RATIOS = [2, 4, 10];
export const BUS_ATTACKS = [0.0001, 0.0003, 0.001, 0.003, 0.01, 0.03];
export const BUS_RELEASES = [0.1, 0.3, 0.6, 1.2];

export interface CompState {
  on: boolean;
  model: CompModel;
  thresholdDb: number;
  ratio: number;
  attackSec: number;
  releaseSec: number;
  makeupDb: number;
  kneeDb: number;
  rms: boolean;
  autoRelease: boolean;
  mix: number;
  key: number;
}

export function compModel(c: CompState) {
  const base = {
    thresholdDb: c.thresholdDb,
    ratio: c.ratio,
    attackSec: c.attackSec,
    releaseSec: c.releaseSec,
    kneeDb: c.kneeDb,
    rms: c.rms,
    feedback: false,
    dual: false,
    linearReleaseDbPerSec: 0,
    makeupDb: c.makeupDb,
    mix: c.mix,
    keyed: c.key >= 0,
  };
  switch (c.model) {
    case "16t":
      return { ...base, rms: true, kneeDb: 10, attackSec: 0.015, linearReleaseDbPerSec: 120 };
    case "opto":
      return { ...base, rms: false, kneeDb: 6, feedback: true, dual: true, attackSec: 0.01, releaseSec: 0.06 };
    case "bus":
      return { ...base, rms: false, kneeDb: 2, dual: c.autoRelease, releaseSec: c.autoRelease ? 0.1 : c.releaseSec };
    default:
      return base;
  }
}

export function compCurveDb(x: number, thresholdDb: number, ratio: number, kneeDb: number) {
  const d = x - thresholdDb;
  if (2 * d < -kneeDb) return 0;
  if (kneeDb > 0 && 2 * Math.abs(d) <= kneeDb) return ((1 / ratio - 1) * (d + kneeDb / 2) ** 2) / (2 * kneeDb);
  return (1 / ratio - 1) * d;
}

export interface DynBandState {
  on: boolean;
  freqHz: number;
  q: number;
  thresholdDb: number;
  rangeDb: number;
}

export const GEQ_FREQS = [
  20, 25, 31.5, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500,
  3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000, 20000,
];
const GEQ_Q = 4.32;

export interface EqBandState {
  type: BiquadFilterType;
  freqHz: number;
  gainDb: number;
  q: number;
}

export interface StripState {
  trimDb: number;
  polarity: boolean;
  hpf: { on: boolean; freqHz: number };
  gate: { on: boolean; keyHpfHz: number; keyLpfHz: number } & Required<GateParams>;
  eq: { on: boolean; bands: EqBandState[] };
  deq: { on: boolean; bands: DynBandState[] };
  comp: CompState;
  geq: { on: boolean; gainsDb: number[] };
  limiter: { on: boolean; ceilingDb: number; releaseSec: number };
  lpf: { on: boolean; freqHz: number };
  delay: { on: boolean; ms: number };
  trans: { on: boolean; attack: number; sustain: number };
  multi: MultiState;
  sat: { on: boolean; driveDb: number; outDb: number };
  trem: { on: boolean; rateHz: number; depth: number };
  duck: { on: boolean; key: number; thresholdDb: number; depthDb: number; attackSec: number; releaseSec: number };
  faderDb: number;
  pan: number;
}

export interface MultiState {
  on: boolean;
  lowHz: number;
  highHz: number;
  ratio: number;
  lowThrDb: number;
  midThrDb: number;
  highThrDb: number;
  lowGainDb: number;
  midGainDb: number;
  highGainDb: number;
}

const multiBands = (m: MultiState) =>
  ([
    [m.lowThrDb, m.lowGainDb, 0.02, 0.2],
    [m.midThrDb, m.midGainDb, 0.01, 0.15],
    [m.highThrDb, m.highGainDb, 0.003, 0.1],
  ] as const).map(([thresholdDb, makeupDb, attackSec, releaseSec]) => ({
    thresholdDb,
    makeupDb,
    attackSec,
    releaseSec,
    ratio: m.ratio,
    kneeDb: 4,
    rms: false,
    feedback: false,
    dual: false,
    linearReleaseDbPerSec: 0,
    mix: 1,
    keyed: false,
  }));

export const FADER_MIN_DB = -60;

export const DEFAULT_STRIP: StripState = {
  trimDb: 0,
  polarity: false,
  hpf: { on: false, freqHz: 80 },
  gate: { on: false, thresholdDb: -40, attackSec: 0.001, holdSec: 0.05, releaseSec: 0.1, rangeDb: 80, keyHpfHz: 20, keyLpfHz: 20000 },
  eq: {
    on: false,
    bands: [
      { type: "lowshelf", freqHz: 100, gainDb: 0, q: 0.7 },
      { type: "peaking", freqHz: 400, gainDb: 0, q: 1 },
      { type: "peaking", freqHz: 2500, gainDb: 0, q: 1 },
      { type: "highshelf", freqHz: 8000, gainDb: 0, q: 0.7 },
    ],
  },
  deq: {
    on: false,
    bands: [
      { on: true, freqHz: 300, q: 1.5, thresholdDb: -30, rangeDb: 6 },
      { on: true, freqHz: 7000, q: 2, thresholdDb: -36, rangeDb: 6 },
    ],
  },
  comp: {
    on: false,
    model: "standard",
    thresholdDb: -20,
    ratio: 4,
    attackSec: 0.01,
    releaseSec: 0.15,
    makeupDb: 0,
    kneeDb: 0,
    rms: false,
    autoRelease: true,
    mix: 1,
    key: -1,
  },
  geq: { on: false, gainsDb: GEQ_FREQS.map(() => 0) },
  limiter: { on: false, ceilingDb: -1, releaseSec: 0.05 },
  lpf: { on: false, freqHz: 12000 },
  delay: { on: false, ms: 0 },
  trans: { on: false, attack: 0, sustain: 0 },
  multi: { on: false, lowHz: 200, highHz: 3000, ratio: 3, lowThrDb: -24, midThrDb: -24, highThrDb: -30, lowGainDb: 0, midGainDb: 0, highGainDb: 0 },
  sat: { on: false, driveDb: 9, outDb: 0 },
  trem: { on: false, rateHz: 5, depth: 0.5 },
  duck: { on: false, key: -1, thresholdDb: -35, depthDb: 12, attackSec: 0.01, releaseSec: 0.4 },
  faderDb: 0,
  pan: 0,
};

export const dbToGain = (db: number) => Math.pow(10, db / 20);

export function peakDb(analyser: AnalyserNode, scratch: Float32Array<ArrayBuffer>) {
  analyser.getFloatTimeDomainData(scratch);
  let peak = 0;
  for (const v of scratch) peak = Math.max(peak, Math.abs(v));
  return 20 * Math.log10(peak || 1e-6);
}

const autoMakeupCancelDb = (thresholdDb: number, ratio: number) => 0.6 * thresholdDb * (1 - 1 / ratio);

type SideWire = [from: AudioNode | "input", to: AudioNode, inputIndex: number];
type Chain = { first: AudioNode; last: AudioNode; side?: SideWire[] };

const ORDER = ["delay", "hpf", "lpf", "gate", "trans", "eq", "deq", "comp", "multi", "sat", "trem", "duck", "geq", "limiter"] as const;
type SectionKey = (typeof ORDER)[number];

class Section {
  readonly input: GainNode;
  readonly output: GainNode;
  private wet: GainNode;
  private dry: GainNode;
  private unplugTimer: ReturnType<typeof setTimeout> | undefined;
  on = false;
  active = false;

  constructor(
    ctx: BaseAudioContext,
    private chain: Chain,
    private onChange: () => void,
  ) {
    this.input = ctx.createGain();
    this.output = ctx.createGain();
    this.wet = ctx.createGain();
    this.dry = ctx.createGain();
    this.wet.gain.value = 0;
    this.input.connect(this.dry).connect(this.output);
    this.wet.connect(this.output);
  }

  private plug(on: boolean) {
    if (on === this.active) return;
    this.active = on;
    const { first, last, side = [] } = this.chain;
    const wires: [AudioNode, AudioNode, number][] = [
      [this.input, first, 0],
      [last, this.wet, 0],
      ...side.map(([from, to, i]): [AudioNode, AudioNode, number] => [from === "input" ? this.input : from, to, i]),
    ];
    for (const [from, to, i] of wires) {
      if (on) from.connect(to, 0, i);
      else from.disconnect(to, 0, i);
    }
    this.onChange();
  }

  setOn(on: boolean, t: number) {
    if (on === this.on) return;
    this.on = on;
    clearTimeout(this.unplugTimer);
    if (on) this.plug(true);
    else this.unplugTimer = setTimeout(() => this.plug(false), 100);
    this.wet.gain.setTargetAtTime(on ? 1 : 0, t, 0.01);
    this.dry.gain.setTargetAtTime(on ? 0 : 1, t, 0.01);
  }
}

export class ChannelStrip {
  private source: AudioBufferSourceNode | null = null;
  private trim: GainNode;
  private polarity: GainNode;
  private compIn: AnalyserNode;
  private limIn: AnalyserNode;
  readonly rta: AnalyserNode;
  private inMeter: AnalyserNode;
  private pre: GainNode;
  private fader: GainNode;
  private outMeter: AnalyserNode;
  private panner: StereoPannerNode;
  private sections: Partial<Record<SectionKey, Section>> = {};
  private wires: [AudioNode, AudioNode][] = [];
  private hpf?: BiquadFilterNode;
  private gate?: { gate: Gate; keyHpf: BiquadFilterNode; keyLpf: BiquadFilterNode };
  private eqBands?: BiquadFilterNode[];
  private comp?: AudioWorkletNode;
  private compGr = 0;
  private deq?: { peaks: BiquadFilterNode[]; bands: BiquadFilterNode[]; det: AudioWorkletNode[] };
  private deqGr: number[];
  private geq?: { bands: (BiquadFilterNode | undefined)[]; last: AudioNode; out: GainNode };
  private limiter?: { comp: DynamicsCompressorNode; gain: GainNode; clip: WaveShaperNode };
  private clipCeilingDb = NaN;
  private lpf?: BiquadFilterNode;
  private delayNode?: DelayNode;
  private trans?: AudioWorkletNode;
  private multi?: { low: BiquadFilterNode[]; mid: BiquadFilterNode[]; high: BiquadFilterNode[]; comps: AudioWorkletNode[] };
  private multiGr = [0, 0, 0];
  private sat?: { shaper: WaveShaperNode; out: GainNode };
  private satDrive = NaN;
  private trem?: { amp: GainNode; lfo: OscillatorNode; depth: GainNode };
  private duck?: AudioWorkletNode;
  private duckGr = 0;
  private keys: Partial<Record<"comp" | "duck", { input: GainNode; source: AudioNode | null }>> = {};
  private scratch = new Float32Array(2048);
  private probed = false;

  constructor(
    private ctx: AudioContext,
    state: StripState,
    private output: AudioNode = ctx.destination,
    private channels = 1,
  ) {
    this.trim = ctx.createGain();
    this.polarity = ctx.createGain();
    const analyser = () => {
      const a = ctx.createAnalyser();
      a.fftSize = 2048;
      return a;
    };
    this.compIn = analyser();
    this.limIn = analyser();
    this.rta = ctx.createAnalyser();
    this.rta.fftSize = 8192;
    this.rta.smoothingTimeConstant = 0.85;
    this.inMeter = analyser();
    this.outMeter = analyser();
    this.pre = ctx.createGain();
    this.fader = ctx.createGain();
    this.panner = ctx.createStereoPanner();
    this.deqGr = state.deq.bands.map(() => 0);

    this.trim.connect(this.polarity).connect(this.inMeter);
    this.pre.connect(this.fader).connect(this.outMeter).connect(this.panner).connect(this.output);
    this.rewire();
    this.apply(state);
  }

  private section(key: SectionKey, build: () => Chain) {
    return (this.sections[key] ??= new Section(this.ctx, build(), () => this.rewire()));
  }

  private rewire() {
    const next: [AudioNode, AudioNode][] = [];
    let at: AudioNode = this.inMeter;
    for (const key of ORDER) {
      const s = this.sections[key];
      if (this.probed && key === "comp") next.push([at, this.compIn]);
      if (this.probed && key === "limiter") next.push([at, this.limIn]);
      if (s?.active) {
        next.push([at, s.input]);
        at = s.output;
      }
      if (this.probed && key === "eq") next.push([at, this.rta]);
    }
    next.push([at, this.pre]);
    const has = (list: [AudioNode, AudioNode][], [a, b]: [AudioNode, AudioNode]) => list.some(([x, y]) => x === a && y === b);
    for (const w of this.wires) if (!has(next, w)) w[0].disconnect(w[1]);
    for (const w of next) if (!has(this.wires, w)) w[0].connect(w[1]);
    this.wires = next;
  }

  get input(): AudioNode {
    return this.trim;
  }

  get keyOut(): AudioNode {
    return this.inMeter;
  }

  setKey(kind: "comp" | "duck", source: AudioNode | null) {
    const key = this.keys[kind];
    if (!key || key.source === source) return;
    key.source?.disconnect(key.input);
    source?.connect(key.input);
    key.source = source;
  }

  get preFader(): AudioNode {
    return this.pre;
  }
  get postPan(): AudioNode {
    return this.panner;
  }
  probe(on: boolean) {
    if (on === this.probed) return;
    this.probed = on;
    this.rewire();
  }
  get postFader(): AudioNode {
    return this.outMeter;
  }

  route(dest: AudioNode) {
    this.panner.disconnect(this.output);
    this.output = dest;
    this.panner.connect(dest);
  }

  play(buffer: AudioBuffer, when = 0, offset = 0) {
    this.stop();
    this.source = this.ctx.createBufferSource();
    this.source.buffer = buffer;
    this.source.loop = true;
    this.source.connect(this.trim);
    this.source.start(when, offset);
  }

  stop() {
    if (!this.source) return;
    try {
      this.source.stop();
    } catch {
    }
    this.source.disconnect();
    this.source = null;
  }

  private prev: StripState | null = null;

  apply(state: StripState) {
    const t = this.ctx.currentTime;
    const set = (p: AudioParam, v: number) => p.setTargetAtTime(v, t, 0.01);
    const prev = this.prev;
    this.prev = state;
    const changed = (k: keyof StripState) => !prev || prev[k] !== state[k];

    if (changed("trimDb")) set(this.trim.gain, dbToGain(state.trimDb));
    if (changed("polarity")) set(this.polarity.gain, state.polarity ? -1 : 1);

    if (changed("hpf")) this.applyHpf(state, t, set);
    if (changed("gate")) this.applyGate(state, t, set);
    if (changed("eq")) this.applyEq(state, t, set);
    if (changed("deq")) this.applyDeq(state, t, set);
    if (changed("comp")) this.applyComp(state, t);
    if (changed("geq")) this.applyGeq(state, t, set);
    if (changed("limiter")) this.applyLimiter(state, t, set);
    if (changed("lpf")) this.applyLpf(state, t, set);
    if (changed("delay")) this.applyDelay(state, t, set);
    if (changed("trans")) this.applyTrans(state, t);
    if (changed("multi")) this.applyMulti(state, t, set);
    if (changed("sat")) this.applySat(state, t, set);
    if (changed("trem")) this.applyTrem(state, t, set);
    if (changed("duck")) this.applyDuck(state, t);

    if (changed("faderDb")) set(this.fader.gain, state.faderDb <= FADER_MIN_DB ? 0 : dbToGain(state.faderDb));
    if (changed("pan")) set(this.panner.pan, state.pan);
  }

  private applyHpf(state: StripState, t: number, set: (p: AudioParam, v: number) => void) {
    if (!state.hpf.on && !this.sections.hpf) return;
    const section = this.section("hpf", () => {
      this.hpf = this.ctx.createBiquadFilter();
      this.hpf.type = "highpass";
      this.hpf.Q.value = 0.707;
      return { first: this.hpf, last: this.hpf };
    });
    section.setOn(state.hpf.on, t);
    set(this.hpf!.frequency, state.hpf.freqHz);
  }

  private applyGate(state: StripState, t: number, set: (p: AudioParam, v: number) => void) {
    if (!state.gate.on && !this.sections.gate) return;
    const section = this.section("gate", () => {
      const gate = createGate(this.ctx, state.gate, this.channels);
      const keyHpf = this.ctx.createBiquadFilter();
      keyHpf.type = "highpass";
      const keyLpf = this.ctx.createBiquadFilter();
      keyLpf.type = "lowpass";
      keyHpf.connect(keyLpf);
      this.gate = { gate, keyHpf, keyLpf };
      return { first: gate.node, last: gate.node, side: [["input", keyHpf, 0], [keyLpf, gate.node, 1]] };
    });
    section.setOn(state.gate.on, t);
    const { gate, keyHpf, keyLpf } = this.gate!;
    const { thresholdDb, attackSec, holdSec, releaseSec, rangeDb, keyHpfHz, keyLpfHz } = state.gate;
    gate.set({ thresholdDb, attackSec, holdSec, releaseSec, rangeDb });
    set(keyHpf.frequency, keyHpfHz);
    set(keyLpf.frequency, keyLpfHz);
  }

  private applyEq(state: StripState, t: number, set: (p: AudioParam, v: number) => void) {
    if (!state.eq.on && !this.sections.eq) return;
    const section = this.section("eq", () => {
      const bands = state.eq.bands.map(() => this.ctx.createBiquadFilter());
      bands.reduce((a, b) => (a.connect(b), b));
      this.eqBands = bands;
      return { first: bands[0], last: bands[bands.length - 1] };
    });
    section.setOn(state.eq.on, t);
    state.eq.bands.forEach((b, i) => {
      const f = this.eqBands![i];
      if (f.type !== b.type) f.type = b.type;
      set(f.frequency, b.freqHz);
      set(f.gain, b.gainDb);
      set(f.Q, b.q);
    });
  }

  private applyDeq(state: StripState, t: number, set: (p: AudioParam, v: number) => void) {
    if (!state.deq.on && !this.sections.deq) return;
    const section = this.section("deq", () => {
      const peaks = state.deq.bands.map(() => {
        const f = this.ctx.createBiquadFilter();
        f.type = "peaking";
        f.gain.automationRate = "k-rate";
        f.gain.value = 0;
        return f;
      });
      peaks.reduce((a, b) => (a.connect(b), b));
      const bands = state.deq.bands.map(() => {
        const f = this.ctx.createBiquadFilter();
        f.type = "bandpass";
        return f;
      });
      const det = state.deq.bands.map((b, i) => {
        const n = new AudioWorkletNode(this.ctx, "diapason-dyneq", {
          outputChannelCount: [1],
          processorOptions: { thresholdDb: b.thresholdDb, rangeDb: b.on ? b.rangeDb : 0 },
        });
        n.port.onmessage = (e) => (this.deqGr[i] = e.data);
        bands[i].connect(n).connect(peaks[i].gain);
        return n;
      });
      this.deq = { peaks, bands, det };
      return { first: peaks[0], last: peaks[peaks.length - 1], side: bands.map((b): SideWire => ["input", b, 0]) };
    });
    section.setOn(state.deq.on, t);
    const { peaks, bands, det } = this.deq!;
    state.deq.bands.forEach((b, i) => {
      set(peaks[i].frequency, b.freqHz);
      set(peaks[i].Q, b.q);
      set(bands[i].frequency, b.freqHz);
      set(bands[i].Q, b.q);
      det[i].port.postMessage({ thresholdDb: b.thresholdDb, rangeDb: b.on ? b.rangeDb : 0 });
    });
  }

  private applyComp(state: StripState, t: number) {
    if (!state.comp.on && !this.sections.comp) return;
    const section = this.section("comp", () => {
      const comp = this.keyed("comp", "diapason-comp", compModel(state.comp));
      comp.port.onmessage = (e) => (this.compGr = e.data);
      this.comp = comp;
      return { first: comp, last: comp };
    });
    section.setOn(state.comp.on, t);
    this.comp!.port.postMessage(compModel(state.comp));
  }

  private worklet(name: string, processorOptions: object, numberOfInputs = 1) {
    return new AudioWorkletNode(this.ctx, name, {
      numberOfInputs,
      outputChannelCount: [this.channels],
      channelCount: this.channels,
      channelCountMode: "explicit",
      processorOptions,
    });
  }

  private keyed(kind: "comp" | "duck", name: string, options: object) {
    const node = this.worklet(name, options, 2);
    const input = this.ctx.createGain();
    input.connect(node, 0, 1);
    this.keys[kind] = { input, source: null };
    return node;
  }

  private filter(type: BiquadFilterType, q: number) {
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    return f;
  }

  private applyLpf(state: StripState, t: number, set: (p: AudioParam, v: number) => void) {
    if (!state.lpf.on && !this.sections.lpf) return;
    const section = this.section("lpf", () => {
      this.lpf = this.filter("lowpass", -3.01);
      return { first: this.lpf, last: this.lpf };
    });
    section.setOn(state.lpf.on, t);
    set(this.lpf!.frequency, state.lpf.freqHz);
  }

  private applyDelay(state: StripState, t: number, set: (p: AudioParam, v: number) => void) {
    if (!state.delay.on && !this.sections.delay) return;
    const section = this.section("delay", () => {
      this.delayNode = this.ctx.createDelay(0.2);
      return { first: this.delayNode, last: this.delayNode };
    });
    section.setOn(state.delay.on, t);
    set(this.delayNode!.delayTime, state.delay.ms / 1000);
  }

  private applyTrans(state: StripState, t: number) {
    if (!state.trans.on && !this.sections.trans) return;
    const section = this.section("trans", () => {
      this.trans = this.worklet("diapason-trans", state.trans);
      return { first: this.trans, last: this.trans };
    });
    section.setOn(state.trans.on, t);
    this.trans!.port.postMessage(state.trans);
  }

  private applyMulti(state: StripState, t: number, set: (p: AudioParam, v: number) => void) {
    if (!state.multi.on && !this.sections.multi) return;
    const section = this.section("multi", () => {
      const input = this.ctx.createGain();
      const sum = this.ctx.createGain();
      const low = [this.filter("lowpass", -3.01), this.filter("lowpass", -3.01), this.filter("allpass", 0.7071)];
      const mid = [this.filter("highpass", -3.01), this.filter("highpass", -3.01), this.filter("lowpass", -3.01), this.filter("lowpass", -3.01)];
      const high = [this.filter("highpass", -3.01), this.filter("highpass", -3.01)];
      const comps = multiBands(state.multi).map((options, i) => {
        const comp = this.worklet("diapason-comp", options);
        comp.port.onmessage = (e) => (this.multiGr[i] = e.data);
        return comp;
      });
      [low, mid, high].forEach((filters, i) => {
        filters.reduce<AudioNode>((at, f) => at.connect(f), input).connect(comps[i]).connect(sum);
      });
      this.multi = { low, mid, high, comps };
      return { first: input, last: sum };
    });
    section.setOn(state.multi.on, t);
    const { low, mid, high, comps } = this.multi!;
    const { lowHz, highHz } = state.multi;
    [low[0], low[1], mid[0], mid[1]].forEach((f) => set(f.frequency, lowHz));
    [low[2], mid[2], mid[3], high[0], high[1]].forEach((f) => set(f.frequency, highHz));
    multiBands(state.multi).forEach((options, i) => comps[i].port.postMessage(options));
  }

  private applySat(state: StripState, t: number, set: (p: AudioParam, v: number) => void) {
    if (!state.sat.on && !this.sections.sat) return;
    const section = this.section("sat", () => {
      const shaper = this.ctx.createWaveShaper();
      shaper.oversample = "2x";
      const out = this.ctx.createGain();
      shaper.connect(out);
      this.sat = { shaper, out };
      return { first: shaper, last: out };
    });
    section.setOn(state.sat.on, t);
    const { shaper, out } = this.sat!;
    set(out.gain, dbToGain(state.sat.outDb));
    if (state.sat.driveDb !== this.satDrive) {
      this.satDrive = state.sat.driveDb;
      const g = dbToGain(state.sat.driveDb);
      shaper.curve = Float32Array.from({ length: 2049 }, (_, i) => Math.tanh(g * (i / 1024 - 1)) / Math.sqrt(g));
    }
  }

  private applyTrem(state: StripState, t: number, set: (p: AudioParam, v: number) => void) {
    if (!state.trem.on && !this.sections.trem) return;
    const section = this.section("trem", () => {
      const amp = this.ctx.createGain();
      const lfo = this.ctx.createOscillator();
      const depth = this.ctx.createGain();
      depth.gain.value = 0;
      lfo.connect(depth).connect(amp.gain);
      lfo.start();
      this.trem = { amp, lfo, depth };
      return { first: amp, last: amp };
    });
    section.setOn(state.trem.on, t);
    const { amp, lfo, depth } = this.trem!;
    set(lfo.frequency, state.trem.rateHz);
    set(depth.gain, state.trem.depth / 2);
    set(amp.gain, 1 - state.trem.depth / 2);
  }

  private applyDuck(state: StripState, t: number) {
    if (!state.duck.on && !this.sections.duck) return;
    const options = { ...state.duck, keyed: state.duck.key >= 0 };
    const section = this.section("duck", () => {
      this.duck = this.keyed("duck", "diapason-duck", options);
      this.duck.port.onmessage = (e) => (this.duckGr = e.data);
      return { first: this.duck, last: this.duck };
    });
    section.setOn(state.duck.on, t);
    this.duck!.port.postMessage(options);
  }

  private applyGeq(state: StripState, t: number, set: (p: AudioParam, v: number) => void) {
    if (!state.geq.on && !this.sections.geq) return;
    const section = this.section("geq", () => {
      const input = this.ctx.createGain();
      const out = this.ctx.createGain();
      input.connect(out);
      this.geq = { bands: [], last: input, out };
      return { first: input, last: out };
    });
    section.setOn(state.geq.on, t);
    const geq = this.geq!;
    state.geq.gainsDb.forEach((g, i) => {
      let band = geq.bands[i];
      if (!band) {
        if (!g) return;
        band = geq.bands[i] = this.filter("peaking", GEQ_Q);
        band.frequency.value = GEQ_FREQS[i];
        geq.last.disconnect(geq.out);
        geq.last.connect(band).connect(geq.out);
        geq.last = band;
      }
      set(band.gain, g);
    });
  }

  private applyLimiter(state: StripState, t: number, set: (p: AudioParam, v: number) => void) {
    if (!state.limiter.on && !this.sections.limiter) return;
    const section = this.section("limiter", () => {
      const comp = this.ctx.createDynamicsCompressor();
      comp.knee.value = 0;
      comp.ratio.value = 20;
      comp.attack.value = 0;
      const gain = this.ctx.createGain();
      const clip = this.ctx.createWaveShaper();
      comp.connect(gain).connect(clip);
      this.limiter = { comp, gain, clip };
      return { first: comp, last: clip };
    });
    section.setOn(state.limiter.on, t);
    const { comp, gain, clip } = this.limiter!;
    set(comp.threshold, state.limiter.ceilingDb);
    set(comp.release, state.limiter.releaseSec);
    set(gain.gain, dbToGain(autoMakeupCancelDb(state.limiter.ceilingDb, 20)));
    if (state.limiter.ceilingDb !== this.clipCeilingDb) {
      this.clipCeilingDb = state.limiter.ceilingDb;
      const c = dbToGain(this.clipCeilingDb);
      clip.curve = Float32Array.from({ length: 4097 }, (_, i) => Math.max(-c, Math.min(c, i / 2048 - 1)));
    }
  }

  get inputPeakDb() {
    return peakDb(this.inMeter, this.scratch);
  }

  get compInDb() {
    return peakDb(this.compIn, this.scratch);
  }
  get limInDb() {
    return peakDb(this.limIn, this.scratch);
  }

  get outputPeakDb() {
    return peakDb(this.outMeter, this.scratch);
  }

  get gateGrDb() {
    return this.sections.gate?.on ? 20 * Math.log10(Math.max(this.gate!.gate.openness, 0.001)) : 0;
  }
  get compGrDb() {
    return this.sections.comp?.on ? this.compGr : 0;
  }
  deqGrDb(i: number) {
    return this.sections.deq?.on ? this.deqGr[i] : 0;
  }
  multiGrDb(band: number) {
    return this.sections.multi?.on ? this.multiGr[band] : 0;
  }
  get duckGrDb() {
    return this.sections.duck?.on ? this.duckGr : 0;
  }
  get limiterGrDb() {
    return this.sections.limiter?.on ? this.limiter!.comp.reduction : 0;
  }
}

let shadow: { hpf: BiquadFilterNode; lpf: BiquadFilterNode; bands: BiquadFilterNode[] } | null = null;

export function stripResponseDb(state: StripState, freqs: Float32Array<ArrayBuffer>): Float32Array {
  if (!shadow) {
    const ctx = new OfflineAudioContext(1, 128, 48000);
    shadow = { hpf: ctx.createBiquadFilter(), lpf: ctx.createBiquadFilter(), bands: state.eq.bands.map(() => ctx.createBiquadFilter()) };
    shadow.lpf.type = "lowpass";
    shadow.lpf.Q.value = -3.01;
    shadow.hpf.type = "highpass";
    shadow.hpf.Q.value = 0.707;
  }
  const total = new Float32Array(freqs.length);
  const mag = new Float32Array(freqs.length);
  const phase = new Float32Array(freqs.length);
  const add = (f: BiquadFilterNode) => {
    f.getFrequencyResponse(freqs, mag, phase);
    for (let i = 0; i < total.length; i++) total[i] += 20 * Math.log10(mag[i]);
  };
  if (state.hpf.on) {
    shadow.hpf.frequency.value = state.hpf.freqHz;
    add(shadow.hpf);
  }
  if (state.lpf.on) {
    shadow.lpf.frequency.value = state.lpf.freqHz;
    add(shadow.lpf);
  }
  if (state.eq.on) {
    state.eq.bands.forEach((b, i) => {
      const f = shadow!.bands[i];
      f.type = b.type;
      f.frequency.value = b.freqHz;
      f.gain.value = b.gainDb;
      f.Q.value = b.q;
      add(f);
    });
  }
  return total;
}
