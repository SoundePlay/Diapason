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

/** Wraps a processing chain with an IN switch: a short crossfade between the
 * processed path and a dry path, so toggling is click-free. A section that is
 * off is unplugged from the graph, so it costs no CPU (13 strips × 31 GEQ
 * bands + worklets would otherwise saturate the audio thread). */
class Section {
  readonly input: GainNode;
  readonly output: GainNode;
  private wet: GainNode;
  private dry: GainNode;
  private plugged = false;
  private unplugTimer: ReturnType<typeof setTimeout> | undefined;
  on = false;

  constructor(
    ctx: BaseAudioContext,
    private first: AudioNode,
    private last: AudioNode,
    private side: SideWire[] = [],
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
    if (on === this.plugged) return;
    this.plugged = on;
    const wires: [AudioNode, AudioNode, number][] = [
      [this.input, this.first, 0],
      [this.last, this.wet, 0],
      ...this.side.map(([from, to, i]): [AudioNode, AudioNode, number] => [from === "input" ? this.input : from, to, i]),
    ];
    for (const [from, to, i] of wires) {
      if (on) from.connect(to, 0, i);
      else from.disconnect(to, 0, i);
    }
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
  private keyHpf: BiquadFilterNode;
  private keyLpf: BiquadFilterNode;
  /** Level entering the compressor / limiter, and the post-EQ spectrum (RTA). */
  private compIn: AnalyserNode;
  private limIn: AnalyserNode;
  readonly rta: AnalyserNode;
  private inMeter: AnalyserNode;
  private hpf: BiquadFilterNode;
  private gate: Gate;
  private eqBands: BiquadFilterNode[];
  private comp: AudioWorkletNode;
  private compGr = 0;
  private deqPeaks: BiquadFilterNode[];
  private deqBands: BiquadFilterNode[];
  private deqDet: AudioWorkletNode[];
  private deqGr: number[];
  private limiter: DynamicsCompressorNode;
  private limGain: GainNode;
  private limClip: WaveShaperNode;
  private clipCeilingDb = NaN;
  private fader: GainNode;
  private outMeter: AnalyserNode;
  private panner: StereoPannerNode;
  private geqBands: BiquadFilterNode[];
  private sections: Record<"hpf" | "gate" | "eq" | "deq" | "comp" | "geq" | "limiter", Section>;
  private scratch = new Float32Array(2048);
  private probed = false;

  constructor(
    private ctx: AudioContext,
    state: StripState,
    private output: AudioNode = ctx.destination,
    channels = 1,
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
    this.keyHpf = ctx.createBiquadFilter();
    this.keyHpf.type = "highpass";
    this.keyLpf = ctx.createBiquadFilter();
    this.keyLpf.type = "lowpass";
    this.inMeter = ctx.createAnalyser();
    this.inMeter.fftSize = 2048;

    this.hpf = ctx.createBiquadFilter();
    this.hpf.type = "highpass";
    this.hpf.Q.value = 0.707;

    this.gate = createGate(ctx, state.gate, channels);

    this.eqBands = state.eq.bands.map(() => ctx.createBiquadFilter());
    this.eqBands.reduce((a, b) => (a.connect(b), b));

    this.comp = new AudioWorkletNode(ctx, "diapason-comp", { processorOptions: compModel(state.comp) });
    this.comp.port.onmessage = (e) => (this.compGr = e.data);

    // Dynamic EQ: peaking filters in series whose gain is driven by a
    // detector on the band-passed input (worklet output -> filter.gain).
    this.deqGr = state.deq.bands.map(() => 0);
    this.deqPeaks = state.deq.bands.map(() => {
      const f = ctx.createBiquadFilter();
      f.type = "peaking";
      f.gain.value = 0;
      return f;
    });
    this.deqPeaks.reduce((a, b) => (a.connect(b), b));
    this.deqBands = state.deq.bands.map(() => {
      const f = ctx.createBiquadFilter();
      f.type = "bandpass";
      return f;
    });
    this.deqDet = state.deq.bands.map((b, i) => {
      const n = new AudioWorkletNode(ctx, "diapason-dyneq", {
        outputChannelCount: [1],
        processorOptions: { thresholdDb: b.thresholdDb, rangeDb: b.on ? b.rangeDb : 0 },
      });
      n.port.onmessage = (e) => (this.deqGr[i] = e.data);
      this.deqBands[i].connect(n).connect(this.deqPeaks[i].gain);
      return n;
    });

    this.geqBands = GEQ_FREQS.map((f) => {
      const band = ctx.createBiquadFilter();
      band.type = "peaking";
      band.frequency.value = f;
      band.Q.value = GEQ_Q;
      return band;
    });
    this.geqBands.reduce((a, b) => (a.connect(b), b));

    // Ratio-20 compressor does the musical limiting; a hard clip at the
    // ceiling catches what its envelope lets through (true brickwall).
    this.limiter = ctx.createDynamicsCompressor();
    this.limiter.knee.value = 0;
    this.limiter.ratio.value = 20;
    this.limiter.attack.value = 0;
    this.limGain = ctx.createGain();
    this.limClip = ctx.createWaveShaper();
    this.limiter.connect(this.limGain).connect(this.limClip);

    this.fader = ctx.createGain();
    this.outMeter = ctx.createAnalyser();
    this.outMeter.fftSize = 2048;
    this.panner = ctx.createStereoPanner();

    this.sections = {
      hpf: new Section(ctx, this.hpf, this.hpf),
      gate: new Section(ctx, this.gate.node, this.gate.node, [[this.keyLpf, this.gate.node, 1]]),
      eq: new Section(ctx, this.eqBands[0], this.eqBands[this.eqBands.length - 1]),
      deq: new Section(ctx, this.deqPeaks[0], this.deqPeaks[this.deqPeaks.length - 1], this.deqBands.map((b): SideWire => ["input", b, 0])),
      comp: new Section(ctx, this.comp, this.comp),
      geq: new Section(ctx, this.geqBands[0], this.geqBands[this.geqBands.length - 1]),
      limiter: new Section(ctx, this.limiter, this.limClip),
    };
    const s = this.sections;
    this.trim.connect(this.polarity).connect(this.inMeter).connect(s.hpf.input);
    s.hpf.output.connect(s.gate.input);
    s.hpf.output.connect(this.keyHpf).connect(this.keyLpf); // into the gate only while it's on
    s.gate.output.connect(s.eq.input);
    s.eq.output.connect(s.deq.input);
    s.deq.output.connect(s.comp.input);
    s.comp.output.connect(s.geq.input);
    s.geq.output.connect(s.limiter.input);
    s.limiter.output.connect(this.fader).connect(this.outMeter).connect(this.panner).connect(this.output);

    this.apply(state);
  }

  /** Where a bus feeds its summed signal in (no source on a bus strip). */
  get input(): AudioNode {
    return this.trim;
  }

  /** Processed, before the fader: the PFL tap. */
  get preFader(): AudioNode {
    return this.sections.limiter.output;
  }
  /** After fader and pan: the AFL tap. */
  get postPan(): AudioNode {
    return this.panner;
  }
  /** The graphs' analysers (RTA, dynamics input) only run on the selected strip. */
  probe(on: boolean) {
    if (on === this.probed) return;
    this.probed = on;
    const taps: [AudioNode, AnalyserNode][] = [
      [this.sections.eq.output, this.rta],
      [this.sections.comp.input, this.compIn],
      [this.sections.limiter.input, this.limIn],
    ];
    for (const [from, to] of taps) {
      if (on) from.connect(to);
      else from.disconnect(to);
    }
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
    if (changed("comp")) {
      this.sections.comp.setOn(state.comp.on, t);
      this.comp.port.postMessage(compModel(state.comp));
    }
    if (changed("geq")) {
      this.sections.geq.setOn(state.geq.on, t);
      state.geq.gainsDb.forEach((g, i) => set(this.geqBands[i].gain, g));
    }
    if (changed("limiter")) this.applyLimiter(state, t, set);

    if (changed("faderDb")) set(this.fader.gain, state.faderDb <= FADER_MIN_DB ? 0 : dbToGain(state.faderDb));
    if (changed("pan")) set(this.panner.pan, state.pan);
  }

  private applyHpf(state: StripState, t: number, set: (p: AudioParam, v: number) => void) {
    this.sections.hpf.setOn(state.hpf.on, t);
    set(this.hpf.frequency, state.hpf.freqHz);
  }

  private applyGate(state: StripState, t: number, set: (p: AudioParam, v: number) => void) {
    this.sections.gate.setOn(state.gate.on, t);
    const { thresholdDb, attackSec, holdSec, releaseSec, rangeDb, keyHpfHz, keyLpfHz } = state.gate;
    this.gate.set({ thresholdDb, attackSec, holdSec, releaseSec, rangeDb });
    set(this.keyHpf.frequency, keyHpfHz);
    set(this.keyLpf.frequency, keyLpfHz);
  }

  private applyEq(state: StripState, t: number, set: (p: AudioParam, v: number) => void) {
    this.sections.eq.setOn(state.eq.on, t);
    state.eq.bands.forEach((b, i) => {
      const f = this.eqBands[i];
      if (f.type !== b.type) f.type = b.type;
      set(f.frequency, b.freqHz);
      set(f.gain, b.gainDb);
      set(f.Q, b.q);
    });
  }

  private applyDeq(state: StripState, t: number, set: (p: AudioParam, v: number) => void) {
    this.sections.deq.setOn(state.deq.on, t);
    state.deq.bands.forEach((b, i) => {
      set(this.deqPeaks[i].frequency, b.freqHz);
      set(this.deqPeaks[i].Q, b.q);
      set(this.deqBands[i].frequency, b.freqHz);
      set(this.deqBands[i].Q, b.q);
      this.deqDet[i].port.postMessage({ thresholdDb: b.thresholdDb, rangeDb: b.on ? b.rangeDb : 0 });
    });
  }

  private applyLimiter(state: StripState, t: number, set: (p: AudioParam, v: number) => void) {
    this.sections.limiter.setOn(state.limiter.on, t);
    set(this.limiter.threshold, state.limiter.ceilingDb);
    set(this.limiter.release, state.limiter.releaseSec);
    set(this.limGain.gain, dbToGain(autoMakeupCancelDb(state.limiter.ceilingDb, 20)));
    if (state.limiter.ceilingDb !== this.clipCeilingDb) {
      // Identity over the shaper's −1..1 input, flat beyond the ceiling
      // (inputs past ±1 read the end points, i.e. ±ceiling too).
      this.clipCeilingDb = state.limiter.ceilingDb;
      const c = dbToGain(this.clipCeilingDb);
      this.limClip.curve = Float32Array.from({ length: 4097 }, (_, i) => Math.max(-c, Math.min(c, i / 2048 - 1)));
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
    return this.sections.gate.on ? 20 * Math.log10(Math.max(this.gate.openness, 0.001)) : 0;
  }
  get compGrDb() {
    return this.sections.comp.on ? this.compGr : 0;
  }
  /** Current cut of each dynamic EQ band, dB (≤ 0). */
  deqGrDb(i: number) {
    return this.sections.deq.on ? this.deqGr[i] : 0;
  }
  get limiterGrDb() {
    return this.sections.limiter.on ? this.limiter.reduction : 0;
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
