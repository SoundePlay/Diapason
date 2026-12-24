import { createGate, type Gate, type GateParams } from "./gate";

export interface FilterParams {
  type: BiquadFilterType;
  frequencyHz: number;
  gainDb: number;
  q: number;
}

export interface CompressorParams {
  thresholdDb: number;
  ratio: number;
  attackSec: number;
  releaseSec: number;
  knee?: number;
}

export interface Voice {
  start(): void;
  stop(): void;
}

abstract class LoopVoice implements Voice {
  protected readonly ctx: BaseAudioContext;
  protected readonly gain: GainNode;
  private readonly source: AudioBufferSourceNode;
  private inserts: AudioNode[] = [];
  private started = false;

  constructor(ctx: BaseAudioContext, buffer: AudioBuffer, outputGain: number) {
    this.ctx = ctx;
    this.source = ctx.createBufferSource();
    this.source.buffer = buffer;
    this.source.loop = true;
    this.gain = ctx.createGain();
    this.gain.gain.value = outputGain;
  }

  protected wire(...inserts: AudioNode[]) {
    this.inserts = inserts;
    let at: AudioNode = this.source;
    for (const node of inserts) at = at.connect(node);
    at.connect(this.gain).connect(this.ctx.destination);
  }

  protected rampTo(param: AudioParam, value: number | undefined, seconds: number) {
    if (value !== undefined) param.linearRampToValueAtTime(value, this.ctx.currentTime + seconds);
  }

  start() {
    if (this.started) return;
    this.source.start();
    this.started = true;
  }

  stop() {
    if (!this.started) return;
    this.source.stop();
    for (const node of [this.source, ...this.inserts, this.gain]) node.disconnect();
    this.started = false;
  }
}

export class FilteredVoice extends LoopVoice {
  private readonly filter: BiquadFilterNode;

  constructor(ctx: BaseAudioContext, buffer: AudioBuffer, initial: FilterParams, private readonly level = 0.8) {
    super(ctx, buffer, level);
    this.filter = ctx.createBiquadFilter();
    this.filter.type = initial.type;
    this.filter.frequency.value = initial.frequencyHz;
    this.filter.gain.value = initial.gainDb;
    this.filter.Q.value = initial.q;
    this.wire(this.filter);
  }

  setFilter(params: Partial<FilterParams>) {
    if (params.type) this.filter.type = params.type;
    this.rampTo(this.filter.frequency, params.frequencyHz, 0.015);
    this.rampTo(this.filter.gain, params.gainDb, 0.015);
    this.rampTo(this.filter.Q, params.q, 0.015);
  }

  setMuted(muted: boolean) {
    this.rampTo(this.gain.gain, muted ? 0 : this.level, 0.03);
  }
}

export class CompressedVoice extends LoopVoice {
  private readonly compressor: DynamicsCompressorNode;

  constructor(ctx: BaseAudioContext, buffer: AudioBuffer, initial: CompressorParams, outputGain = 0.8) {
    super(ctx, buffer, outputGain);
    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = initial.thresholdDb;
    this.compressor.ratio.value = initial.ratio;
    this.compressor.attack.value = initial.attackSec;
    this.compressor.release.value = initial.releaseSec;
    this.compressor.knee.value = initial.knee ?? 6;
    this.wire(this.compressor);
  }

  setParams(params: Partial<CompressorParams>) {
    this.rampTo(this.compressor.threshold, params.thresholdDb, 0.02);
    this.rampTo(this.compressor.ratio, params.ratio, 0.02);
    this.rampTo(this.compressor.attack, params.attackSec, 0.02);
    this.rampTo(this.compressor.release, params.releaseSec, 0.02);
  }
}

export class GatedVoice extends LoopVoice {
  private readonly gate: Gate;

  constructor(ctx: BaseAudioContext, buffer: AudioBuffer, initial: GateParams, outputGain = 0.8) {
    super(ctx, buffer, outputGain);
    this.gate = createGate(ctx, initial);
    this.wire(this.gate.node);
  }

  setParams(params: Partial<GateParams>) {
    this.gate.set(params);
  }
}

export class MultiBandVoice extends LoopVoice {
  private readonly bands: BiquadFilterNode[];

  constructor(ctx: BaseAudioContext, buffer: AudioBuffer, frequenciesHz: number[], gainsDb: number[], outputGain = 0.8) {
    super(ctx, buffer, outputGain);
    this.bands = frequenciesHz.map((frequency, i) => {
      const band = ctx.createBiquadFilter();
      band.type = "peaking";
      band.frequency.value = frequency;
      band.Q.value = 1.0;
      band.gain.value = gainsDb[i] ?? 0;
      return band;
    });
    this.wire(...this.bands);
  }

  setBandGain(index: number, gainDb: number) {
    const band = this.bands[index];
    if (band) this.rampTo(band.gain, gainDb, 0.015);
  }
}

export class InsertVoice extends LoopVoice {
  constructor(ctx: BaseAudioContext, buffer: AudioBuffer, insert: AudioNode, outputGain = 0.8) {
    super(ctx, buffer, outputGain);
    this.wire(insert);
  }
}
