import type { AudioEngine } from "../../audio/AudioEngine";
import { Mixer } from "../../audio/mixer/Mixer";
import type { MixState } from "../../audio/mixer/state";
import { renderTracks, TRACK_SECONDS } from "../../audio/stems";
import type { ChannelStrip } from "../../audio/strip/ChannelStrip";
import { stripOf, type Sel } from "./selection";

export interface PlaybackState {
  playing: boolean;
  solo: number | null;
  buffers: AudioBuffer[] | null;
  shifts: number[];
}

export const IDLE_PLAYBACK: PlaybackState = { playing: false, solo: null, buffers: null, shifts: [] };

export const durationOf = (buffers: AudioBuffer[] | null) => buffers?.[0]?.duration ?? TRACK_SECONDS;

export class Playback {
  private mixer: Mixer | null = null;
  private mix: MixState | null = null;
  private position = 0;
  private heads: (number | undefined)[] = [];
  private state = IDLE_PLAYBACK;

  constructor(
    private readonly engine: AudioEngine,
    private readonly publish: (state: PlaybackState) => void,
  ) {}

  private update(patch: Partial<PlaybackState>) {
    this.state = { ...this.state, ...patch };
    this.publish(this.state);
  }

  private get duration() {
    return durationOf(this.state.buffers);
  }

  private get sounding() {
    return this.state.playing || this.state.solo !== null;
  }

  now = () => (this.state.playing && this.mixer ? this.mixer.position : this.position);

  within = (to: number) => Math.min(Math.max(to, 0), this.duration - 0.05);

  trackNow = (i: number) => {
    if (this.state.solo === i && this.mixer) return this.mixer.position;
    const head = this.heads[i];
    if (head !== undefined) return head;
    const t = (this.now() + (this.state.shifts[i] ?? 0)) % this.duration;
    return t < 0 ? t + this.duration : t;
  };

  private pause() {
    this.position = this.mixer?.position ?? 0;
    this.mixer?.stop();
    this.update({ playing: false });
  }

  halt = () => {
    if (this.state.playing) this.pause();
    this.endSolo();
  };

  private endSolo() {
    const i = this.state.solo;
    if (i === null) return;
    this.heads[i] = this.mixer!.position;
    this.mixer!.stop();
    this.update({ solo: null });
    this.mixer!.apply(this.mix!);
  }

  private async ready(mix: MixState, sel: Sel) {
    const ctx = await this.engine.ensureContext();
    this.mix ??= mix;
    this.mixer ??= new Mixer(ctx, this.mix);
    this.probe(sel);
    return { mixer: this.mixer, buffers: this.state.buffers ?? (await renderTracks()) };
  }

  async toggle(mix: MixState, sel: Sel) {
    if (this.state.playing) return this.pause();
    const { mixer, buffers } = await this.ready(mix, sel);
    this.endSolo();
    this.heads = [];
    mixer.play(buffers, this.position, this.state.shifts);
    this.update({ buffers, playing: true });
  }

  async toggleSolo(i: number, mix: MixState, sel: Sel) {
    if (this.state.solo === i) return this.endSolo();
    const { mixer, buffers } = await this.ready(mix, sel);
    if (this.state.playing) this.pause();
    this.endSolo();
    const from = this.trackNow(i);
    this.update({ buffers, solo: i });
    mixer.apply(this.soloMix(this.mix!));
    mixer.playOne(i, buffers[i], from);
  }

  private soloMix(mix: MixState): MixState {
    return this.state.solo === null ? mix : { ...mix, listen: this.state.solo };
  }

  private playSoloFrom(sec: number) {
    const i = this.state.solo!;
    this.mixer!.playOne(i, this.state.buffers![i], sec);
  }

  seek = (to: number) => {
    this.position = this.within(to);
    this.heads = [];
    this.update({ shifts: [] });
    if (this.state.solo !== null) this.playSoloFrom(this.position);
    else if (this.state.playing) this.mixer?.play(this.state.buffers!, this.position);
  };

  seekTrack(i: number, to: number, count: number) {
    if (this.state.solo === i) this.playSoloFrom(this.within(to));
    else this.shiftTrack(i, this.within(to) - this.now(), count);
  }

  shiftTrack(i: number, shift: number, count: number) {
    const rounded = Math.abs(shift) < 0.05 ? 0 : shift;
    this.heads[i] = undefined;
    this.update({ shifts: Array.from({ length: count }, (_, j) => (j === i ? rounded : (this.state.shifts[j] ?? 0))) });
    if (this.state.playing) this.mixer?.moveTrack(i, this.state.buffers![i], shift);
  }

  load(buffers: AudioBuffer[] | null) {
    this.engine.dispose();
    this.mixer = null;
    this.position = 0;
    this.heads = [];
    this.update({ buffers, shifts: [], playing: false, solo: null });
  }

  apply(mix: MixState) {
    this.mix = mix;
    this.mixer?.apply(this.soloMix(mix));
  }

  stop() {
    this.mixer?.stop();
  }

  probe(sel: Sel) {
    this.mixer?.probe(stripOf(this.mixer, sel));
  }

  strip(sel: Sel): ChannelStrip | null {
    return this.sounding && this.mixer ? stripOf(this.mixer, sel) : null;
  }

  meter(read: (mixer: Mixer) => number, idle = -60) {
    return () => (this.mixer && this.sounding ? read(this.mixer) : idle);
  }
}
