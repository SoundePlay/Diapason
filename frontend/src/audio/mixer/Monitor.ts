export class Monitor {
  readonly mainOut: GainNode;
  private readonly output: GainNode;
  private tap: AudioNode | null = null;

  constructor(ctx: BaseAudioContext) {
    this.mainOut = ctx.createGain();
    this.output = ctx.createGain();
    this.mainOut.connect(ctx.destination);
    this.output.connect(ctx.destination);
  }

  listen(tap: AudioNode | null, t: number) {
    if (tap === this.tap) return;
    this.tap?.disconnect(this.output);
    this.tap = tap;
    tap?.connect(this.output);
    this.mainOut.gain.setTargetAtTime(tap ? 0 : 1, t, 0.01);
  }
}
