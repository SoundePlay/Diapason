import { ChannelStrip, dbToGain, FADER_MIN_DB, peakDb, type StripState } from "./ChannelStrip";

// A small desk: N input channels, each routed to Main LR or to a group
// (an audio sub-mix with its own fader), plus DCAs. A DCA carries no audio:
// it only offsets the faders of the channels assigned to it, like on an SQ6.

export type Route = "lr" | "g1" | "g2";

export interface ChannelState {
  name: string;
  strip: StripState;
  route: Route;
  mute: boolean;
  solo: boolean;
  /** One flag per DCA. */
  dcas: boolean[];
}

export interface BusState {
  name: string;
  faderDb: number;
  mute: boolean;
}

export interface MixState {
  channels: ChannelState[];
  groups: BusState[];
  dcas: BusState[];
  main: BusState;
}

/** The gain a channel's fader really applies once mute, solo and its DCAs are
 * taken into account (FADER_MIN_DB = closed). */
export function effectiveFaderDb(mix: MixState, i: number): number {
  const c = mix.channels[i];
  const dcas = mix.dcas.filter((_, d) => c.dcas[d]);
  const soloedOut = !c.solo && mix.channels.some((ch) => ch.solo);
  const closed = (b: { faderDb: number }) => b.faderDb <= FADER_MIN_DB;
  if (c.mute || soloedOut || closed(c.strip) || dcas.some((d) => d.mute || closed(d))) return FADER_MIN_DB;
  return c.strip.faderDb + dcas.reduce((sum, d) => sum + d.faderDb, 0);
}

const busGain = (b: BusState) => (b.mute || b.faderDb <= FADER_MIN_DB ? 0 : dbToGain(b.faderDb));

/** Post-fader stereo bus: input -> fader -> L/R meters -> output. */
class Bus {
  readonly input: GainNode;
  readonly fader: GainNode;
  private meters: AnalyserNode[];
  private scratch = new Float32Array(2048);

  constructor(ctx: AudioContext, output: AudioNode) {
    this.input = ctx.createGain();
    this.fader = ctx.createGain();
    this.input.connect(this.fader).connect(output);
    const split = ctx.createChannelSplitter(2);
    this.fader.connect(split);
    this.meters = [0, 1].map((ch) => {
      const a = ctx.createAnalyser();
      a.fftSize = 2048;
      split.connect(a, ch);
      return a;
    });
  }

  /** [L, R] post-fader peaks, dBFS. */
  get peaksDb() {
    return this.meters.map((m) => peakDb(m, this.scratch));
  }
}

export class Mixer {
  readonly strips: ChannelStrip[];
  readonly groups: Bus[];
  readonly main: Bus;
  private routes: Route[];

  constructor(private ctx: AudioContext, state: MixState) {
    this.main = new Bus(ctx, ctx.destination);
    this.groups = state.groups.map(() => new Bus(ctx, this.main.input));
    this.strips = state.channels.map((c) => new ChannelStrip(ctx, c.strip, this.main.input));
    this.routes = state.channels.map(() => "lr");
    this.apply(state);
  }

  play(buffers: AudioBuffer[]) {
    const when = this.ctx.currentTime + 0.05;
    this.strips.forEach((s, i) => s.play(buffers[i], when));
  }

  stop() {
    this.strips.forEach((s) => s.stop());
  }

  apply(state: MixState) {
    const t = this.ctx.currentTime;
    state.channels.forEach((c, i) => {
      if (this.routes[i] !== c.route) {
        this.routes[i] = c.route;
        this.strips[i].route(c.route === "lr" ? this.main.input : this.groups[c.route === "g1" ? 0 : 1].input);
      }
      this.strips[i].apply({ ...c.strip, faderDb: effectiveFaderDb(state, i) });
    });
    state.groups.forEach((g, i) => this.groups[i].fader.gain.setTargetAtTime(busGain(g), t, 0.01));
    this.main.fader.gain.setTargetAtTime(busGain(state.main), t, 0.01);
  }
}
