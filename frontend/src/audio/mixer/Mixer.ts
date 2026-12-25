import { ChannelStrip } from "../strip/ChannelStrip";
import type { StripState } from "../strip/state";
import { AuxSends } from "./AuxSends";
import { Bus } from "./Bus";
import { FxSends } from "./FxSends";
import { Monitor } from "./Monitor";
import { effectiveFaderDb, groupIndex, isMuted, type Listen, type MixState, type Route } from "./state";

export class Mixer {
  readonly strips: ChannelStrip[];
  readonly groups: Bus[];
  readonly main: Bus;
  readonly fxReturns: Bus[];
  readonly auxes: Bus[];
  private readonly monitor: Monitor;
  private readonly fxSends: FxSends;
  private readonly auxSends: AuxSends;
  private readonly routes: Route[];
  private probed: ChannelStrip | null = null;
  private startedAt = 0;
  private duration = 0;

  constructor(private readonly ctx: BaseAudioContext, state: MixState) {
    this.monitor = new Monitor(ctx);
    this.main = new Bus(ctx, this.monitor.mainOut);
    this.groups = state.groups.map(() => new Bus(ctx, this.main.input));
    this.fxReturns = state.fx.map(() => new Bus(ctx, this.main.input));
    this.strips = state.channels.map((c) => new ChannelStrip(ctx, c.strip, this.main.input, c.stereo ? 2 : 1));
    this.fxSends = new FxSends(ctx, this.strips, this.fxReturns);
    const offAir = ctx.createGain();
    this.auxes = state.aux.map(() => new Bus(ctx, offAir));
    this.auxSends = new AuxSends(ctx, this.strips, this.auxes);
    this.routes = state.channels.map(() => "lr");
    this.apply(state);
  }

  play(buffers: AudioBuffer[], from = 0, shifts: number[] = [], lead = 0.05) {
    const when = this.ctx.currentTime + lead;
    this.duration = buffers[0].duration;
    const offset = from % this.duration;
    this.startedAt = when - offset;
    this.strips.forEach((s, i) => s.play(buffers[i], when, this.wrap(offset + (shifts[i] ?? 0))));
  }

  playOne(i: number, buffer: AudioBuffer, from: number) {
    this.stop();
    const when = this.ctx.currentTime + 0.05;
    this.duration = buffer.duration;
    this.startedAt = when - from;
    this.strips[i].play(buffer, when, this.wrap(from));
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
    state.channels.forEach((_, i) => this.applyChannel(state, i, t));
    state.groups.forEach((g, i) => this.groups[i].apply(g, t));
    this.fxSends.apply(state.fx, t);
    state.aux.forEach((a, i) => this.auxes[i].apply(a, t));
    this.main.apply(state.main, t);
    this.applyKeys(state);
    this.monitor.listen(this.listenTap(state.listen ?? null, !!state.afl), t);
  }

  private applyRoute(i: number, route: Route) {
    if (this.routes[i] === route) return;
    this.routes[i] = route;
    this.strips[i].route(route === "lr" ? this.main.input : this.groups[groupIndex(route)].input);
  }

  private applyChannel(state: MixState, i: number, t: number) {
    const channel = state.channels[i];
    this.applyRoute(i, channel.route);
    this.strips[i].apply({ ...channel.strip, faderDb: effectiveFaderDb(state, i) });
    channel.sends.forEach((db, fx) => this.fxSends.set(i, fx, db, t));
    const muted = isMuted(state, i);
    channel.aux.forEach((db, aux) => this.auxSends.set(i, aux, { db, post: state.aux[aux].post, muted }, t));
  }

  private stripsWithState(state: MixState): [ChannelStrip, StripState][] {
    const pair = (strips: ChannelStrip[], states: { strip: StripState }[]) => states.map((s, i): [ChannelStrip, StripState] => [strips[i], s.strip]);
    const procs = (buses: Bus[]) => buses.map((b) => b.proc);
    return [
      ...pair(this.strips, state.channels),
      ...pair(procs(this.groups), state.groups),
      ...pair(procs(this.fxReturns), state.fx),
      ...pair(procs(this.auxes), state.aux),
      [this.main.proc, state.main.strip],
    ];
  }

  private applyKeys(state: MixState) {
    const source = (channel: number) => this.strips[channel]?.keyOut ?? null;
    for (const [strip, settings] of this.stripsWithState(state)) {
      strip.setKey("comp", source(settings.comp.key));
      strip.setKey("duck", source(settings.duck.key));
    }
  }

  private listenTap(target: Listen | null, afl: boolean): AudioNode | null {
    if (target === null) return null;
    if (typeof target === "number") return afl ? this.strips[target].postPan : this.strips[target].preFader;
    const bus = this.listenBus(target);
    return afl ? bus.fader : bus.proc.postPan;
  }

  private listenBus(target: Exclude<Listen, number>) {
    if (target.startsWith("fx")) return this.fxReturns[Number(target.slice(2))];
    return (target.startsWith("a") ? this.auxes : this.groups)[Number(target.slice(1))];
  }

  probe(strip: ChannelStrip | null) {
    if (strip === this.probed) return;
    this.probed?.probe(false);
    this.probed = strip;
    strip?.probe(true);
  }
}
