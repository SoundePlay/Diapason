import { ChannelStrip, dbToGain, DEFAULT_STRIP, FADER_MIN_DB, peakDb, type StripState } from "./ChannelStrip";
import { FxEngine, type FxParams, type FxType } from "./Fx";

// A small desk: N input channels, each routed to Main LR or to a group
// (an audio sub-mix with its own fader), plus DCAs and FX engines. A DCA
// carries no audio: it only offsets the faders of the channels assigned to it,
// like on an SQ6. Groups and Main LR have their own processing (EQ, comp…).

export type Route = "lr" | "g1" | "g2";
/** What PAFL can listen to: a channel, a group or an FX return. */
export type Listen = number | `g${number}` | `fx${number}`;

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
  /** The channel plays a stereo file. */
  stereo?: boolean;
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
  /** PAFL: hear only this strip instead of Main LR. */
  listen?: Listen | null;
  /** PAFL point: after the fader and pan (AFL) instead of before (PFL). */
  afl?: boolean;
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
  /** Built at the first send: a reverb nobody feeds still costs CPU. */
  private fx: (FxEngine | undefined)[] = [];
  /** Created on first use: an unused send costs nothing. */
  private sends: (GainNode | undefined)[][];
  private routes: Route[];
  private mainOut: GainNode;
  private monitor: GainNode;
  private tap: AudioNode | null = null;
  private probed: ChannelStrip | null = null;

  constructor(private ctx: AudioContext, state: MixState) {
    this.mainOut = ctx.createGain();
    this.monitor = ctx.createGain();
    this.mainOut.connect(ctx.destination);
    this.monitor.connect(ctx.destination);
    this.main = new Bus(ctx, this.mainOut);
    this.groups = state.groups.map(() => new Bus(ctx, this.main.input));
    this.fxReturns = state.fx.map(() => new Bus(ctx, this.main.input));
    this.strips = state.channels.map((c) => new ChannelStrip(ctx, c.strip, this.main.input, c.stereo ? 2 : 1));
    this.sends = this.strips.map(() => []);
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
      c.sends.forEach((db, k) => {
        let send = this.sends[i][k];
        if (!send) {
          if (db <= FADER_MIN_DB) return;
          send = this.sends[i][k] = this.ctx.createGain();
          send.gain.value = 0;
          const fx = (this.fx[k] ??= new FxEngine(this.ctx, this.fxReturns[k].input));
          this.strips[i].postFader.connect(send).connect(fx.input);
        }
        send.gain.setTargetAtTime(db <= FADER_MIN_DB ? 0 : dbToGain(db), t, 0.01);
      });
    });
    state.groups.forEach((g, i) => this.groups[i].apply(g, t));
    state.fx.forEach((f, i) => {
      this.fx[i]?.apply(f.type, f.params);
      this.fxReturns[i].apply(f, t);
    });
    this.main.apply(state.main, t);
    this.listen(state.listen ?? null, !!state.afl, t);
  }

  /** PAFL: the monitors get the tapped signal; Main LR (and its meters) keeps running. */
  private listen(target: Listen | null, afl: boolean, t: number) {
    let tap: AudioNode | null = null;
    if (typeof target === "number") tap = afl ? this.strips[target].postPan : this.strips[target].preFader;
    else if (target !== null) {
      const bus = target.startsWith("fx") ? this.fxReturns[Number(target.slice(2))] : this.groups[Number(target.slice(1))];
      tap = afl ? bus.fader : bus.proc.postPan;
    }
    if (tap === this.tap) return;
    this.tap?.disconnect(this.monitor);
    this.tap = tap;
    tap?.connect(this.monitor);
    this.mainOut.gain.setTargetAtTime(tap ? 0 : 1, t, 0.01);
  }

  /** Runs the graph analysers on the selected strip only. */
  probe(strip: ChannelStrip | null) {
    if (strip === this.probed) return;
    this.probed?.probe(false);
    this.probed = strip;
    strip?.probe(true);
  }
}
