import { FxEngine } from "../fx/FxEngine";
import { ChannelStrip } from "../strip/ChannelStrip";
import { FADER_MIN_DB } from "../strip/state";
import type { Bus } from "./Bus";
import { sendGain, type FxState } from "./state";

export class FxSends {
  private readonly engines: (FxEngine | undefined)[] = [];
  private readonly sends: (GainNode | undefined)[][];

  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly strips: ChannelStrip[],
    private readonly returns: Bus[],
  ) {
    this.sends = strips.map(() => []);
  }

  private connect(channel: number, fx: number) {
    const send = this.ctx.createGain();
    send.gain.value = 0;
    const engine = (this.engines[fx] ??= new FxEngine(this.ctx, this.returns[fx].input));
    this.strips[channel].postFader.connect(send).connect(engine.input);
    return send;
  }

  set(channel: number, fx: number, db: number, t: number) {
    if (!this.sends[channel][fx] && db <= FADER_MIN_DB) return;
    const send = (this.sends[channel][fx] ??= this.connect(channel, fx));
    send.gain.setTargetAtTime(sendGain(db), t, 0.01);
  }

  apply(states: FxState[], t: number) {
    states.forEach((state, i) => {
      this.engines[i]?.apply(state.type, state.params);
      this.returns[i].apply(state, t);
    });
  }
}
