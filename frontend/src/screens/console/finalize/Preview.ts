import { RATE } from "../../../audio/master";

export type Side = "before" | "after";
export type Sound = Record<Side, Float32Array[]>;

function toBuffer(channels: Float32Array[]) {
  const buffer = new AudioBuffer({ numberOfChannels: channels.length, length: channels[0].length, sampleRate: RATE });
  channels.forEach((samples, i) => buffer.getChannelData(i).set(samples));
  return buffer;
}

export class Preview {
  private ctx: AudioContext | null = null;
  private node: AudioBufferSourceNode | null = null;
  private side: Side | null = null;
  private startedAt = 0;
  private sound: Sound | null = null;

  constructor(private readonly publish: (side: Side | null) => void) {}

  swap(sound: Sound) {
    this.sound = sound;
    if (this.side) this.play(this.side);
  }

  play(side: Side) {
    const ctx = (this.ctx ??= new AudioContext({ sampleRate: RATE }));
    const buffer = toBuffer(this.sound![side]);
    const offset = this.node ? (ctx.currentTime - this.startedAt) % buffer.duration : 0;
    this.halt();
    const node = ctx.createBufferSource();
    node.buffer = buffer;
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
