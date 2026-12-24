import { ChannelStrip, dbToGain, DEFAULT_STRIP, FADER_MIN_DB, peakDb, type StripState } from "./ChannelStrip";
import { FxEngine, type FxParams, type FxType } from "./Fx";

export type Route = "lr" | "g1" | "g2";
export type Listen = number | `g${number}` | `fx${number}` | `a${number}`;

export interface ChannelState {
  name: string;
  strip: StripState;
  route: Route;
  mute: boolean;
  solo: boolean;
  dcas: boolean[];
  sends: number[];
  aux: number[];
  mutes: boolean[];
  stereo?: boolean;
}

export interface BusState {
  name: string;
  faderDb: number;
  mute: boolean;
}

export interface MixBusState extends BusState {
  strip: StripState;
}

export interface AuxState extends MixBusState {
  post: boolean;
}

export interface FxState extends MixBusState {
  type: FxType;
  params: FxParams;
}

export interface MixState {
  channels: ChannelState[];
  groups: MixBusState[];
  dcas: BusState[];
  fx: FxState[];
  aux: AuxState[];
  muteGroups: boolean[];
  main: MixBusState;
  listen?: Listen | null;
  afl?: boolean;
}

export function isMuted(mix: MixState, i: number): boolean {
  const c = mix.channels[i];
  return c.mute || c.mutes.some((on, g) => on && mix.muteGroups[g]) || mix.dcas.some((d, k) => c.dcas[k] && d.mute);
}

export function effectiveFaderDb(mix: MixState, i: number): number {
  const c = mix.channels[i];
  const dcas = mix.dcas.filter((_, d) => c.dcas[d]);
  const soloedOut = !c.solo && mix.channels.some((ch) => ch.solo);
  const closed = (b: { faderDb: number }) => b.faderDb <= FADER_MIN_DB;
  if (isMuted(mix, i) || soloedOut || closed(c.strip) || dcas.some(closed)) return FADER_MIN_DB;
  return c.strip.faderDb + dcas.reduce((sum, d) => sum + d.faderDb, 0);
}

const busGain = (b: BusState) => (b.mute || b.faderDb <= FADER_MIN_DB ? 0 : dbToGain(b.faderDb));

class Bus {
  readonly input: AudioNode;
  readonly fader: GainNode;
  readonly proc: ChannelStrip;
  private meters: AnalyserNode[];
  private scratch = new Float32Array(2048);

  constructor(ctx: AudioContext, output: AudioNode) {
    this.fader = ctx.createGain();
    this.proc = new ChannelStrip(ctx, DEFAULT_STRIP, this.fader, 2);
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
  readonly auxes: Bus[];
  private auxSends: ({ gain: GainNode; post: boolean } | undefined)[][];
  private fx: (FxEngine | undefined)[] = [];
  private sends: (GainNode | undefined)[][];
  private routes: Route[];
  private mainOut: GainNode;
  private monitor: GainNode;
  private tap: AudioNode | null = null;
  private probed: ChannelStrip | null = null;
  private startedAt = 0;
  private duration = 0;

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
    const offAir = ctx.createGain();
    this.auxes = state.aux.map(() => new Bus(ctx, offAir));
    this.auxSends = this.strips.map(() => []);
    this.routes = state.channels.map(() => "lr");
    this.apply(state);
  }

  play(buffers: AudioBuffer[], from = 0, shifts: number[] = []) {
    const when = this.ctx.currentTime + 0.05;
    this.duration = buffers[0].duration;
    const offset = from % this.duration;
    this.startedAt = when - offset;
    this.strips.forEach((s, i) => s.play(buffers[i], when, this.wrap(offset + (shifts[i] ?? 0))));
  }

  moveTrack(i: number, buffer: AudioBuffer, shift: number) {
    const when = this.ctx.currentTime + 0.05;
    this.strips[i].play(buffer, when, this.wrap(when - this.startedAt + shift));
  }

  private wrap(sec: number) {
    return ((sec % this.duration) + this.duration) % this.duration;
  }

  get position() {
    return Math.max(0, this.ctx.currentTime - this.startedAt) % this.duration;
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
      c.aux.forEach((db, k) => this.auxSend(state, i, k, db, t));
    });
    state.groups.forEach((g, i) => this.groups[i].apply(g, t));
    state.fx.forEach((f, i) => {
      this.fx[i]?.apply(f.type, f.params);
      this.fxReturns[i].apply(f, t);
    });
    state.aux.forEach((a, i) => this.auxes[i].apply(a, t));
    this.main.apply(state.main, t);
    this.key(state);
    this.listen(state.listen ?? null, !!state.afl, t);
  }

  private auxSend(state: MixState, i: number, k: number, db: number, t: number) {
    const { post } = state.aux[k];
    let send = this.auxSends[i][k];
    const tap = () => (post ? this.strips[i].postFader : this.strips[i].preFader);
    if (!send) {
      if (db <= FADER_MIN_DB) return;
      send = this.auxSends[i][k] = { gain: this.ctx.createGain(), post };
      send.gain.gain.value = 0;
      tap().connect(send.gain).connect(this.auxes[k].input);
    } else if (send.post !== post) {
      (send.post ? this.strips[i].postFader : this.strips[i].preFader).disconnect(send.gain);
      tap().connect(send.gain);
      send.post = post;
    }
    const silent = db <= FADER_MIN_DB || (!post && isMuted(state, i));
    send.gain.gain.setTargetAtTime(silent ? 0 : dbToGain(db), t, 0.01);
  }

  private key(state: MixState) {
    const source = (k: number) => this.strips[k]?.keyOut ?? null;
    const pairs: [ChannelStrip, StripState][] = [
      ...state.channels.map((c, i): [ChannelStrip, StripState] => [this.strips[i], c.strip]),
      ...state.groups.map((g, i): [ChannelStrip, StripState] => [this.groups[i].proc, g.strip]),
      ...state.fx.map((f, i): [ChannelStrip, StripState] => [this.fxReturns[i].proc, f.strip]),
      ...state.aux.map((a, i): [ChannelStrip, StripState] => [this.auxes[i].proc, a.strip]),
      [this.main.proc, state.main.strip],
    ];
    for (const [strip, s] of pairs) {
      strip.setKey("comp", source(s.comp.key));
      strip.setKey("duck", source(s.duck.key));
    }
  }

  private listen(target: Listen | null, afl: boolean, t: number) {
    let tap: AudioNode | null = null;
    if (typeof target === "number") tap = afl ? this.strips[target].postPan : this.strips[target].preFader;
    else if (target !== null) {
      const bus = target.startsWith("fx")
        ? this.fxReturns[Number(target.slice(2))]
        : (target.startsWith("a") ? this.auxes : this.groups)[Number(target.slice(1))];
      tap = afl ? bus.fader : bus.proc.postPan;
    }
    if (tap === this.tap) return;
    this.tap?.disconnect(this.monitor);
    this.tap = tap;
    tap?.connect(this.monitor);
    this.mainOut.gain.setTargetAtTime(tap ? 0 : 1, t, 0.01);
  }

  probe(strip: ChannelStrip | null) {
    if (strip === this.probed) return;
    this.probed?.probe(false);
    this.probed = strip;
    strip?.probe(true);
  }
}
