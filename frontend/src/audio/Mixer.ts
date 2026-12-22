import { ChannelStrip, dbToGain, DEFAULT_STRIP, FADER_MIN_DB, peakDb, type StripState } from "./ChannelStrip";
import { FxEngine, type FxParams, type FxType } from "./Fx";

// A small desk: N input channels, each routed to Main LR or to a group
// (an audio sub-mix with its own fader), plus DCAs and FX engines. A DCA
// carries no audio: it only offsets the faders of the channels assigned to it,
// like on an SQ6. Groups and Main LR have their own processing (EQ, comp…).

export type Route = "lr" | "g1" | "g2";

export interface ChannelState {
  name: string;
  strip: StripState;
  route: Route;
  mute: boolean;
  solo: boolean;
  /** One flag per DCA. */
  dcas: boolean[];
  /** Post-fader send level to each FX engine, dB (FADER_MIN_DB = off). */
  sends: number[];
}

export interface BusState {
  name: string;
  faderDb: number;
  mute: boolean;
}

/** An audio bus (group, Main LR): fader + processing. */
export interface MixBusState extends BusState {
  strip: StripState;
}

export interface FxState extends BusState {
  type: FxType;
  params: FxParams;
}

export interface MixState {
  channels: ChannelState[];
  groups: MixBusState[];
  dcas: BusState[];
  fx: FxState[];
  main: MixBusState;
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

/** Stereo bus: input -> processing -> fader -> L/R meters -> output. */
class Bus {
  readonly input: AudioNode;
  readonly fader: GainNode;
  /** The bus processing (gate/trim unused); its own fader stays at 0 dB. */
  readonly proc: ChannelStrip;
  private meters: AnalyserNode[];
  private scratch = new Float32Array(2048);

  constructor(ctx: AudioContext, output: AudioNode) {
    this.fader = ctx.createGain();
    this.proc = new ChannelStrip(ctx, DEFAULT_STRIP, this.fader);
    this.input = this.proc.input;
    this.fader.connect(output);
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

  apply(b: BusState & { strip?: StripState }, t: number) {
    if (b.strip) this.proc.apply({ ...b.strip, trimDb: 0, faderDb: 0, pan: 0 });
    this.fader.gain.setTargetAtTime(busGain(b), t, 0.01);
  }
}

export class Mixer {
  readonly strips: ChannelStrip[];
  readonly groups: Bus[];
  readonly main: Bus;
  readonly fxReturns: Bus[];
  private fx: FxEngine[];
  private sends: GainNode[][];
  private routes: Route[];

  constructor(private ctx: AudioContext, state: MixState) {
    this.main = new Bus(ctx, ctx.destination);
    this.groups = state.groups.map(() => new Bus(ctx, this.main.input));
    this.fxReturns = state.fx.map(() => new Bus(ctx, this.main.input));
    this.fx = this.fxReturns.map((r) => new FxEngine(ctx, r.input));
    this.strips = state.channels.map((c) => new ChannelStrip(ctx, c.strip, this.main.input));
    this.sends = this.strips.map((s) =>
      this.fx.map((fx) => {
        const g = ctx.createGain();
        g.gain.value = 0;
        s.postFader.connect(g).connect(fx.input);
        return g;
      }),
    );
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
      c.sends.forEach((db, k) => this.sends[i][k].gain.setTargetAtTime(db <= FADER_MIN_DB ? 0 : dbToGain(db), t, 0.01));
    });
    state.groups.forEach((g, i) => this.groups[i].apply(g, t));
    state.fx.forEach((f, i) => {
      this.fx[i].apply(f.type, f.params);
      this.fxReturns[i].apply(f, t);
    });
    this.main.apply(state.main, t);
  }
}
