import { builderFor, type Live } from "./builders";
import { impulse } from "./impulse";
import { Rack } from "./Rack";
import { isReverb, type FxParams, type FxType } from "./types";

const DEPTH_SCALE: Partial<Record<FxType, number>> = { phaser: 700, chorus: 0.006, sub: 3 };
const BASE_TIME_SEC: Partial<Record<FxType, number>> = { chorus: 0.015, flanger: 0.005 };
const IMPULSE_DEBOUNCE_MS = 150;

export class FxEngine {
  readonly input: GainNode;
  private readonly rack: Rack;
  private type: FxType | null = null;
  private decaySec = NaN;
  private live: Live = {};
  private impulseTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly output: AudioNode,
  ) {
    this.input = ctx.createGain();
    this.rack = new Rack(ctx);
  }

  apply(type: FxType, params: FxParams) {
    if (type !== this.type) this.build(type, params);
    else if (isReverb(type) && params.decaySec !== this.decaySec) this.scheduleImpulse(type, params.decaySec);
    this.tune(type, params);
  }

  private build(type: FxType, params: FxParams) {
    this.teardown();
    this.type = type;
    this.decaySec = params.decaySec;
    this.live = builderFor(type, params.decaySec)(this.rack, this.input, this.output);
  }

  private scheduleImpulse(type: FxType, decaySec: number) {
    this.decaySec = decaySec;
    clearTimeout(this.impulseTimer);
    this.impulseTimer = setTimeout(() => {
      if (this.live.convolver) this.live.convolver.buffer = impulse(this.ctx, type, decaySec);
    }, IMPULSE_DEBOUNCE_MS);
  }

  private tune(type: FxType, params: FxParams) {
    const t = this.ctx.currentTime;
    const ramp = (target: AudioParam | undefined, value: number) => target?.setTargetAtTime(value, t, 0.02);
    const { preDelay, damp, rate, depth, time, feedback } = this.live;
    ramp(preDelay, params.preDelayMs / 1000);
    ramp(damp, params.dampHz);
    ramp(rate, params.rateHz);
    ramp(depth, params.depth * (DEPTH_SCALE[type] ?? 0.003));
    time?.forEach((p) => ramp(p, BASE_TIME_SEC[type] ?? params.timeMs / 1000));
    feedback?.forEach((p) => ramp(p, Math.min(params.feedback, 0.95)));
  }

  private teardown() {
    clearTimeout(this.impulseTimer);
    this.input.disconnect();
    this.rack.dispose();
    this.live = {};
  }
}
