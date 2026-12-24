import { createAnalyser, dbToGain, peakDb } from "../levels";
import { sat, trem } from "./color";
import { comp, deq, duck, gate, limiter, multi, trans } from "./dynamics";
import type { ModuleFactory, StripHost, StripModule } from "./module";
import { repatch, type Wire } from "./patch";
import { Section } from "./Section";
import { FADER_MIN_DB, type StripState } from "./state";
import { delay, eq, geq, hpf, lpf } from "./tone";

const ORDER = ["delay", "hpf", "lpf", "gate", "trans", "eq", "deq", "comp", "multi", "sat", "trem", "duck", "geq", "limiter"] as const;
type SectionKey = (typeof ORDER)[number];
type KeyKind = "comp" | "duck";

const FACTORIES: { [K in SectionKey]: ModuleFactory<StripState[K]> } = { delay, hpf, lpf, gate, trans, eq, deq, comp, multi, sat, trem, duck, geq, limiter };

type Slot<K extends SectionKey> = { section: Section; module: StripModule<StripState[K]> };

export class ChannelStrip {
  private source: AudioBufferSourceNode | null = null;
  private readonly trim: GainNode;
  private readonly polarity: GainNode;
  private readonly pre: GainNode;
  private readonly fader: GainNode;
  private readonly panner: StereoPannerNode;
  readonly rta: AnalyserNode;
  private readonly inMeter: AnalyserNode;
  private readonly compIn: AnalyserNode;
  private readonly limIn: AnalyserNode;
  private readonly outMeter: AnalyserNode;
  private readonly slots: { [K in SectionKey]?: Slot<K> } = {};
  private readonly keys: Partial<Record<KeyKind, { input: GainNode; source: AudioNode | null }>> = {};
  private readonly host: StripHost;
  private wires: Wire[] = [];
  private readonly scratch = new Float32Array(2048);
  private probed = false;
  private prev: StripState | null = null;

  constructor(
    private readonly ctx: BaseAudioContext,
    state: StripState,
    private output: AudioNode = ctx.destination,
    channels = 1,
  ) {
    this.host = { ctx, channels, ramp: (param, value) => param.setTargetAtTime(value, ctx.currentTime, 0.01) };
    this.trim = ctx.createGain();
    this.polarity = ctx.createGain();
    this.pre = ctx.createGain();
    this.fader = ctx.createGain();
    this.panner = ctx.createStereoPanner();
    this.compIn = createAnalyser(ctx);
    this.limIn = createAnalyser(ctx);
    this.inMeter = createAnalyser(ctx);
    this.outMeter = createAnalyser(ctx);
    this.rta = createAnalyser(ctx, 8192);
    this.rta.smoothingTimeConstant = 0.85;

    this.trim.connect(this.polarity).connect(this.inMeter);
    this.pre.connect(this.fader).connect(this.outMeter).connect(this.panner).connect(this.output);
    this.rewire();
    this.apply(state);
  }

  private probeWires(at: AudioNode, key: SectionKey): Wire[] {
    if (!this.probed) return [];
    if (key === "comp") return [[at, this.compIn]];
    if (key === "limiter") return [[at, this.limIn]];
    return [];
  }

  private rewire() {
    const next: Wire[] = [];
    let at: AudioNode = this.inMeter;
    for (const key of ORDER) {
      next.push(...this.probeWires(at, key));
      const section = this.slots[key]?.section;
      if (section?.active) {
        next.push([at, section.input]);
        at = section.output;
      }
      if (this.probed && key === "eq") next.push([at, this.rta]);
    }
    next.push([at, this.pre]);
    this.wires = repatch(this.wires, next);
  }

  private createSlot<K extends SectionKey>(key: K, settings: StripState[K]): Slot<K> {
    const factory: ModuleFactory<StripState[K]> = FACTORIES[key];
    const module = factory(this.host, settings);
    if (module.keyInput) this.keys[key as KeyKind] = { input: module.keyInput, source: null };
    return { section: new Section(this.ctx, module.chain, () => this.rewire()), module };
  }

  private applySection<K extends SectionKey>(key: K, settings: StripState[K], t: number) {
    let slot: Slot<K> | undefined = this.slots[key];
    if (!slot) {
      if (!settings.on) return;
      slot = this.createSlot(key, settings);
      (this.slots as Record<K, Slot<K>>)[key] = slot;
    }
    slot.section.setOn(settings.on, t);
    slot.module.update(settings);
  }

  apply(state: StripState) {
    const t = this.ctx.currentTime;
    const prev = this.prev;
    this.prev = state;
    const changed = (key: keyof StripState) => !prev || prev[key] !== state[key];

    if (changed("trimDb")) this.host.ramp(this.trim.gain, dbToGain(state.trimDb));
    if (changed("polarity")) this.host.ramp(this.polarity.gain, state.polarity ? -1 : 1);
    for (const key of ORDER) if (changed(key)) this.applySection(key, state[key], t);
    if (changed("faderDb")) this.host.ramp(this.fader.gain, state.faderDb <= FADER_MIN_DB ? 0 : dbToGain(state.faderDb));
    if (changed("pan")) this.host.ramp(this.panner.pan, state.pan);
  }

  setKey(kind: KeyKind, source: AudioNode | null) {
    const key = this.keys[kind];
    if (!key || key.source === source) return;
    key.source?.disconnect(key.input);
    source?.connect(key.input);
    key.source = source;
  }

  probe(on: boolean) {
    if (on === this.probed) return;
    this.probed = on;
    this.rewire();
  }

  route(destination: AudioNode) {
    this.panner.disconnect(this.output);
    this.output = destination;
    this.panner.connect(destination);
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
    this.source?.stop();
    this.source?.disconnect();
    this.source = null;
  }

  get input(): AudioNode {
    return this.trim;
  }

  get keyOut(): AudioNode {
    return this.inMeter;
  }

  get preFader(): AudioNode {
    return this.pre;
  }

  get postFader(): AudioNode {
    return this.outMeter;
  }

  get postPan(): AudioNode {
    return this.panner;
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

  private reduction(key: SectionKey, band = 0) {
    const slot = this.slots[key];
    return slot?.section.on ? (slot.module.reductionDb?.(band) ?? 0) : 0;
  }

  get gateGrDb() {
    return this.reduction("gate");
  }

  get compGrDb() {
    return this.reduction("comp");
  }

  deqGrDb(band: number) {
    return this.reduction("deq", band);
  }

  multiGrDb(band: number) {
    return this.reduction("multi", band);
  }

  get duckGrDb() {
    return this.reduction("duck");
  }

  get limiterGrDb() {
    return this.reduction("limiter");
  }
}
