import { createAnalyser, peakDb } from "../levels";
import { ChannelStrip } from "../strip/ChannelStrip";
import { DEFAULT_STRIP, type StripState } from "../strip/state";
import { busGain, type BusState } from "./state";

export class Bus {
  readonly input: AudioNode;
  readonly fader: GainNode;
  readonly proc: ChannelStrip;
  private readonly meters: AnalyserNode[];
  private readonly scratch = new Float32Array(2048);

  constructor(ctx: BaseAudioContext, output: AudioNode) {
    this.fader = ctx.createGain();
    this.proc = new ChannelStrip(ctx, DEFAULT_STRIP, this.fader, 2);
    this.input = this.proc.input;
    this.fader.connect(output);
    const split = ctx.createChannelSplitter(2);
    this.fader.connect(split);
    this.meters = [0, 1].map((ch) => {
      const analyser = createAnalyser(ctx);
      split.connect(analyser, ch);
      return analyser;
    });
  }

  get peaksDb() {
    return this.meters.map((m) => peakDb(m, this.scratch));
  }

  apply(b: BusState & { strip?: StripState }, t: number) {
    if (b.strip) this.proc.apply({ ...b.strip, trimDb: 0, faderDb: 0, pan: 0 });
    this.fader.gain.setTargetAtTime(busGain(b), t, 0.01);
  }
}
