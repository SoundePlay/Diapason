import type { Chain } from "./module";

export class Section {
  readonly input: GainNode;
  readonly output: GainNode;
  private readonly wet: GainNode;
  private readonly dry: GainNode;
  private unplugTimer: ReturnType<typeof setTimeout> | undefined;
  on = false;
  active = false;

  constructor(
    ctx: BaseAudioContext,
    private readonly chain: Chain,
    private readonly onChange: () => void,
  ) {
    this.input = ctx.createGain();
    this.output = ctx.createGain();
    this.wet = ctx.createGain();
    this.dry = ctx.createGain();
    this.wet.gain.value = 0;
    this.input.connect(this.dry).connect(this.output);
    this.wet.connect(this.output);
  }

  private wires(): [AudioNode, AudioNode, number][] {
    const { first, last, side = [] } = this.chain;
    return [
      [this.input, first, 0],
      [last, this.wet, 0],
      ...side.map(([from, to, i]): [AudioNode, AudioNode, number] => [from === "input" ? this.input : from, to, i]),
    ];
  }

  private plug(on: boolean) {
    if (on === this.active) return;
    this.active = on;
    for (const [from, to, i] of this.wires()) {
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
