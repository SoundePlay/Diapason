import { RATE } from "./master";

export type Sound<S extends string> = Record<S, Float32Array[]>;

function toBuffer(channels: Float32Array[]) {
  const buffer = new AudioBuffer({ numberOfChannels: channels.length, length: channels[0].length, sampleRate: RATE });
  channels.forEach((samples, i) => buffer.getChannelData(i).set(samples));
  return buffer;
}

export class Preview<S extends string> {
  private ctx: AudioContext | null = null;
  private node: AudioBufferSourceNode | null = null;
  private side: S | null = null;
  private startedAt = 0;
  private sound: Sound<S> | null = null;

  constructor(
    private readonly publish: (side: S | null) => void,
    private readonly looping?: S,
  ) {}

  swap(sound: Sound<S>) {
    this.sound = sound;
    if (this.side) this.play(this.side);
  }

  play(side: S) {
    const ctx = (this.ctx ??= new AudioContext({ sampleRate: RATE }));
    const buffer = toBuffer(this.sound![side]);
    const offset = this.node ? (ctx.currentTime - this.startedAt) % buffer.duration : 0;
    this.halt();
    const node = ctx.createBufferSource();
    node.buffer = buffer;
    node.loop = side === this.looping;
    node.connect(ctx.destination);
    node.onended = () => this.node === node && this.stop();
    node.start(0, offset);
    this.node = node;
    this.startedAt = ctx.currentTime - offset;
    this.side = side;
    this.publish(side);
  }

  stop() {
    this.halt();
    this.side = null;
    this.publish(null);
  }

  elapsed() {
    return this.ctx && this.node?.buffer ? (this.ctx.currentTime - this.startedAt) % this.node.buffer.duration : null;
  }

  private halt() {
    const node = this.node;
    this.node = null;
    node?.stop();
  }

  close() {
    this.halt();
    void this.ctx?.close();
    this.ctx = null;
  }
}
