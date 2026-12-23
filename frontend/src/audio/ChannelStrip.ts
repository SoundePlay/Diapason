import { createGate, type Gate, type GateParams } from "./AudioEngine";

/** Compressor models: the desk's own, plus the DEEP-style models
 * (16T, OptTronik, Bus). Each sets the detector and ballistics; the knobs a
 * model doesn't expose are fixed by it. */
export type CompModel = "standard" | "16t" | "opto" | "bus";
export const COMP_MODELS: Record<CompModel, { label: string; help: string }> = {
  standard: {
    label: "Standard",
    help: "Le compresseur de base de la console : tous les réglages, détection crête ou RMS, genou réglable.",
  },
  "16t": {
    label: "16T",
    help: "Inspiré du compresseur VCA américain à trois boutons (seuil, ratio, gain). Détection RMS, genou très doux, attaque et relâchement qui suivent le signal. Simple et efficace sur la basse, la caisse claire, le kick.",
  },
  opto: {
    label: "OptTronik",
    help: "Inspiré de l'amplificateur de nivellement électro-optique. Attaque douce, relâchement en deux temps (rapide puis lent après un long passage compressé). Très musical sur la voix et la basse.",
  },
  bus: {
    label: "Bus",
    help: "Inspiré du compresseur VCA de console britannique. Ratios, attaques et relâchements par crans, relâchement Auto. Donne de la cohésion et du punch à un groupe ou au Main LR.",
  },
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
  /** Bus model: program-dependent release instead of releaseSec. */
  autoRelease: boolean;
  /** Parallel compression: 0 = dry only, 1 = compressed only. */
  mix: number;
}

/** What the compressor processor really runs for a given model. */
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
  };
  switch (c.model) {
    case "16t": // RMS, very soft knee, release at a constant 120 dB/s
      return { ...base, rms: true, kneeDb: 10, attackSec: 0.015, linearReleaseDbPerSec: 120 };
    case "opto": // feedback detector, soft attack, two-stage release
      return { ...base, rms: false, kneeDb: 6, feedback: true, dual: true, attackSec: 0.01, releaseSec: 0.06 };
    case "bus": // feed-forward VCA, small knee, auto = fast + slow release
      return { ...base, rms: false, kneeDb: 2, dual: c.autoRelease, releaseSec: c.autoRelease ? 0.1 : c.releaseSec };
    default:
      return base;
  }
}

/** Static output gain change (dB, ≤ 0) of the gain computer at input `x` dBFS. */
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
  /** Maximum cut, dB. */
  rangeDb: number;
}

// One console input channel, in the processing order of a real desk
// (SQ6-style): Trim -> Polarity -> HPF -> Gate (with filtered sidechain) -> 4-band PEQ -> Dynamic EQ -> Compressor -> 31-band
// GEQ -> Limiter -> Fader -> Pan. Each section has an IN switch. (On a desk the
// GEQ lives on the outputs; here it sits before the limiter, which stays last.)

/** ISO 1/3-octave centres, as printed on a 31-band graphic EQ. */
export const GEQ_FREQS = [
  20, 25, 31.5, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500,
  3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000, 20000,
];
const GEQ_Q = 4.32; // constant-Q, 1/3-octave bandwidth

export interface EqBandState {
  type: BiquadFilterType;
  freqHz: number;
  gainDb: number;
  q: number;
}

export interface StripState {
  trimDb: number;
  /** Polarity (phase) invert, the Ø button. */
  polarity: boolean;
  hpf: { on: boolean; freqHz: number };
  /** keyHpfHz / keyLpfHz filter only what the gate listens to, not the audio. */
  gate: { on: boolean; keyHpfHz: number; keyLpfHz: number } & Required<GateParams>;
  eq: { on: boolean; bands: EqBandState[] };
  /** Dynamic EQ: bands that cut only while their frequency range is too loud. */
  deq: { on: boolean; bands: DynBandState[] };
  comp: CompState;
  geq: { on: boolean; gainsDb: number[] };
  limiter: { on: boolean; ceilingDb: number; releaseSec: number };
  /** At or below FADER_MIN_DB the fader is fully closed (−∞). */
  faderDb: number;
  pan: number;
}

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
  },
  geq: { on: false, gainsDb: GEQ_FREQS.map(() => 0) },
  limiter: { on: false, ceilingDb: -1, releaseSec: 0.05 },
  faderDb: 0,
  pan: 0,
};

export const dbToGain = (db: number) => Math.pow(10, db / 20);

/** Peak of an analyser's current block, dBFS (scratch must be fftSize long). */
export function peakDb(analyser: AnalyserNode, scratch: Float32Array<ArrayBuffer>) {
  analyser.getFloatTimeDomainData(scratch);
  let peak = 0;
  for (const v of scratch) peak = Math.max(peak, Math.abs(v));
  return 20 * Math.log10(peak || 1e-6);
}

/** DynamicsCompressorNode silently adds makeup gain of −0.6·T·(1−1/R) dB
 * (spec's fullRangeGain^−0.6; measured identical in Chrome, knee 0). Real
 * desks are unity below threshold, so this cancels it. */
const autoMakeupCancelDb = (thresholdDb: number, ratio: number) => 0.6 * thresholdDb * (1 - 1 / ratio);

/** A wire that only exists while a section is on. "input" = the section input. */
type SideWire = [from: AudioNode | "input", to: AudioNode, inputIndex: number];
type Chain = { first: AudioNode; last: AudioNode; side?: SideWire[] };

const ORDER = ["hpf", "gate", "eq", "deq", "comp", "geq", "limiter"] as const;
type SectionKey = (typeof ORDER)[number];

/** Wraps a processing chain with an IN switch: a short crossfade between the
 * processed path and a dry path, so toggling is click-free.
 * A section only exists once it has been switched on, and is only in the
 * strip's chain while it is on: 35 flat channels cost almost nothing, instead
 * of saturating the audio thread and dropping out. */
class Section {
  readonly input: GainNode;
  readonly output: GainNode;
  private wet: GainNode;
  private dry: GainNode;
  private unplugTimer: ReturnType<typeof setTimeout> | undefined;
  on = false;
  /** In the strip's chain (stays true during the fade-out). */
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
    else this.unplugTimer = setTimeout(() => this.plug(false), 100); // after the crossfade
    this.wet.gain.setTargetAtTime(on ? 1 : 0, t, 0.01);
    this.dry.gain.setTargetAtTime(on ? 0 : 1, t, 0.01);
  }
}

export class ChannelStrip {
  private source: AudioBufferSourceNode | null = null;
  private trim: GainNode;
  private polarity: GainNode;
  /** Level entering the compressor / limiter, and the post-EQ spectrum (RTA). */
  private compIn: AnalyserNode;
  private limIn: AnalyserNode;
  readonly rta: AnalyserNode;
  private inMeter: AnalyserNode;
  /** End of the processing chain, before the fader. */
  private pre: GainNode;
  private fader: GainNode;
  private outMeter: AnalyserNode;
  private panner: StereoPannerNode;
  private sections: Partial<Record<SectionKey, Section>> = {};
  private wires: [AudioNode, AudioNode][] = [];
  // Processing nodes, built the first time their section is switched on.
  private hpf?: BiquadFilterNode;
  private gate?: { gate: Gate; keyHpf: BiquadFilterNode; keyLpf: BiquadFilterNode };
  private eqBands?: BiquadFilterNode[];
  private comp?: AudioWorkletNode;
  private compGr = 0;
  private deq?: { peaks: BiquadFilterNode[]; bands: BiquadFilterNode[]; det: AudioWorkletNode[] };
  private deqGr: number[];
  private geqBands?: BiquadFilterNode[];
  private limiter?: { comp: DynamicsCompressorNode; gain: GainNode; clip: WaveShaperNode };
  private clipCeilingDb = NaN;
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

  /** Chains the sections that are on (and the graph taps), changing only the wires that differ. */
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

  /** Where a bus feeds its summed signal in (no source on a bus strip). */
  get input(): AudioNode {
    return this.trim;
  }

  /** Processed, before the fader: the PFL tap. */
  get preFader(): AudioNode {
    return this.pre;
  }
  /** After fader and pan: the AFL tap. */
  get postPan(): AudioNode {
    return this.panner;
  }
  /** The graphs' analysers (RTA, dynamics input) only run on the selected strip. */
  probe(on: boolean) {
    if (on === this.probed) return;
    this.probed = on;
    this.rewire();
  }
  /** Post-fader, pre-pan tap for FX sends. */
  get postFader(): AudioNode {
    return this.outMeter;
  }

  /** Sends the post-pan signal to another bus (Main LR or a group). */
  route(dest: AudioNode) {
    this.panner.disconnect(this.output); // only the routing, not a PAFL tap
    this.output = dest;
    this.panner.connect(dest);
  }

  /** `when` (context time) lets several strips start sample-aligned. */
  play(buffer: AudioBuffer, when = 0) {
    this.stop();
    this.source = this.ctx.createBufferSource();
    this.source.buffer = buffer;
    this.source.loop = true;
    this.source.connect(this.trim);
    this.source.start(when);
  }

  stop() {
    if (!this.source) return;
    try {
      this.source.stop();
    } catch {
      // already stopped
    }
    this.source.disconnect();
    this.source = null;
  }

  private prev: StripState | null = null;

  /** State objects are immutable, so only what actually changed is re-sent. */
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

    if (changed("faderDb")) set(this.fader.gain, state.faderDb <= FADER_MIN_DB ? 0 : dbToGain(state.faderDb));
    if (changed("pan")) set(this.panner.pan, state.pan);
  }

  // Each apply* does nothing until its section has been switched on once.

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
      // The key (sidechain) is a filtered copy of what enters the section.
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

  /** Dynamic EQ: peaking filters in series whose gain is driven by a detector
   * on the band-passed input (worklet output -> filter.gain). */
  private applyDeq(state: StripState, t: number, set: (p: AudioParam, v: number) => void) {
    if (!state.deq.on && !this.sections.deq) return;
    const section = this.section("deq", () => {
      const peaks = state.deq.bands.map(() => {
        const f = this.ctx.createBiquadFilter();
        f.type = "peaking";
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
      const comp = new AudioWorkletNode(this.ctx, "diapason-comp", { processorOptions: compModel(state.comp) });
      comp.port.onmessage = (e) => (this.compGr = e.data);
      this.comp = comp;
      return { first: comp, last: comp };
    });
    section.setOn(state.comp.on, t);
    this.comp!.port.postMessage(compModel(state.comp));
  }

  private applyGeq(state: StripState, t: number, set: (p: AudioParam, v: number) => void) {
    if (!state.geq.on && !this.sections.geq) return;
    const section = this.section("geq", () => {
      const bands = GEQ_FREQS.map((f) => {
        const band = this.ctx.createBiquadFilter();
        band.type = "peaking";
        band.frequency.value = f;
        band.Q.value = GEQ_Q;
        return band;
      });
      bands.reduce((a, b) => (a.connect(b), b));
      this.geqBands = bands;
      return { first: bands[0], last: bands[bands.length - 1] };
    });
    section.setOn(state.geq.on, t);
    state.geq.gainsDb.forEach((g, i) => set(this.geqBands![i].gain, g));
  }

  private applyLimiter(state: StripState, t: number, set: (p: AudioParam, v: number) => void) {
    if (!state.limiter.on && !this.sections.limiter) return;
    const section = this.section("limiter", () => {
      // Ratio-20 compressor does the musical limiting; a hard clip at the
      // ceiling catches what its envelope lets through (true brickwall).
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
      // Identity over the shaper's −1..1 input, flat beyond the ceiling
      // (inputs past ±1 read the end points, i.e. ±ceiling too).
      this.clipCeilingDb = state.limiter.ceilingDb;
      const c = dbToGain(this.clipCeilingDb);
      clip.curve = Float32Array.from({ length: 4097 }, (_, i) => Math.max(-c, Math.min(c, i / 2048 - 1)));
    }
  }

  /** Post-trim (pre-processing) peak, dBFS. */
  get inputPeakDb() {
    return peakDb(this.inMeter, this.scratch);
  }

  /** Peak entering the compressor / limiter, dBFS. */
  get compInDb() {
    return peakDb(this.compIn, this.scratch);
  }
  get limInDb() {
    return peakDb(this.limIn, this.scratch);
  }

  /** Post-fader peak, dBFS. */
  get outputPeakDb() {
    return peakDb(this.outMeter, this.scratch);
  }

  /** Gain reduction (≤ 0 dB) of each dynamics section; 0 when bypassed. */
  get gateGrDb() {
    return this.sections.gate?.on ? 20 * Math.log10(Math.max(this.gate!.gate.openness, 0.001)) : 0;
  }
  get compGrDb() {
    return this.sections.comp?.on ? this.compGr : 0;
  }
  /** Current cut of each dynamic EQ band, dB (≤ 0). */
  deqGrDb(i: number) {
    return this.sections.deq?.on ? this.deqGr[i] : 0;
  }
  get limiterGrDb() {
    return this.sections.limiter?.on ? this.limiter!.comp.reduction : 0;
  }
}

// Shadow filters on a tiny offline context: the EQ display reads exact,
// instantly-set values while the live filters glide (and works before any
// AudioContext exists, i.e. before the first click).
let shadow: { hpf: BiquadFilterNode; bands: BiquadFilterNode[] } | null = null;

/** Combined HPF + EQ magnitude response in dB at `freqs`, as the strip would
 * apply it (bypassed sections contribute 0 dB). */
export function stripResponseDb(state: StripState, freqs: Float32Array<ArrayBuffer>): Float32Array {
  if (!shadow) {
    const ctx = new OfflineAudioContext(1, 128, 48000);
    shadow = { hpf: ctx.createBiquadFilter(), bands: state.eq.bands.map(() => ctx.createBiquadFilter()) };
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
