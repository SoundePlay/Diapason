export class Rack {
  private nodes: AudioNode[] = [];
  private oscillators: OscillatorNode[] = [];

  constructor(readonly ctx: BaseAudioContext) {}

  private keep<T extends AudioNode>(node: T) {
    this.nodes.push(node);
    return node;
  }

  delay(maxSeconds: number) {
    return this.keep(this.ctx.createDelay(maxSeconds));
  }

  gain(value = 1) {
    const node = this.keep(this.ctx.createGain());
    node.gain.value = value;
    return node;
  }

  filter(type: BiquadFilterType) {
    const node = this.keep(this.ctx.createBiquadFilter());
    node.type = type;
    return node;
  }

  convolver() {
    const node = this.keep(this.ctx.createConvolver());
    node.normalize = false;
    return node;
  }

  stereoMerger() {
    return this.keep(this.ctx.createChannelMerger(2));
  }

  worklet(name: string) {
    return this.keep(new AudioWorkletNode(this.ctx, name, { outputChannelCount: [1] }));
  }

  lfo() {
    const node = this.keep(this.ctx.createOscillator());
    node.start();
    this.oscillators.push(node);
    return node;
  }

  dispose() {
    this.oscillators.forEach((o) => o.stop());
    this.nodes.forEach((n) => n.disconnect());
    this.oscillators = [];
    this.nodes = [];
  }
}
