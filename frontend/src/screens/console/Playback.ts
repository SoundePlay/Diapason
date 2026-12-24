import type { AudioEngine } from "../../audio/AudioEngine";
import { Mixer } from "../../audio/mixer/Mixer";
import type { MixState } from "../../audio/mixer/state";
import { renderTracks, TRACK_SECONDS } from "../../audio/stems";
import type { ChannelStrip } from "../../audio/strip/ChannelStrip";
import { stripOf, type Sel } from "./selection";

export interface PlaybackState {
  playing: boolean;
  buffers: AudioBuffer[] | null;
  shifts: number[];
}

export const IDLE_PLAYBACK: PlaybackState = { playing: false, buffers: null, shifts: [] };

export const durationOf = (buffers: AudioBuffer[] | null) => buffers?.[0]?.duration ?? TRACK_SECONDS;

export class Playback {
  private mixer: Mixer | null = null;
  private position = 0;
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

  now = () => (this.state.playing && this.mixer ? this.mixer.position : this.position);

  within = (to: number) => Math.min(Math.max(to, 0), this.duration - 0.05);

  trackNow = (i: number) => {
    const t = (this.now() + (this.state.shifts[i] ?? 0)) % this.duration;
    return t < 0 ? t + this.duration : t;
  };

  private pause() {
    this.position = this.mixer?.position ?? 0;
    this.mixer?.stop();
    this.update({ playing: false });
  }

  private async start(mix: MixState, sel: Sel) {
    const ctx = await this.engine.ensureContext();
    this.mixer ??= new Mixer(ctx, mix);
    this.probe(sel);
    const buffers = this.state.buffers ?? (await renderTracks());
    this.mixer.play(buffers, this.position, this.state.shifts);
    this.update({ buffers, playing: true });
  }

  async toggle(mix: MixState, sel: Sel) {
    if (this.state.playing) this.pause();
    else await this.start(mix, sel);
  }

  seek = (to: number) => {
    this.position = this.within(to);
    this.update({ shifts: [] });
    if (this.state.playing) this.mixer?.play(this.state.buffers!, this.position);
  };

  shiftTrack(i: number, shift: number, count: number) {
    const rounded = Math.abs(shift) < 0.05 ? 0 : shift;
    this.update({ shifts: Array.from({ length: count }, (_, j) => (j === i ? rounded : (this.state.shifts[j] ?? 0))) });
    if (this.state.playing) this.mixer?.moveTrack(i, this.state.buffers![i], shift);
  }

  load(buffers: AudioBuffer[] | null) {
    this.engine.dispose();
    this.mixer = null;
    this.position = 0;
    this.update({ buffers, shifts: [], playing: false });
  }

  apply(mix: MixState) {
    this.mixer?.apply(mix);
  }

  stop() {
    this.mixer?.stop();
  }

  probe(sel: Sel) {
    this.mixer?.probe(stripOf(this.mixer, sel));
  }

  strip(sel: Sel): ChannelStrip | null {
    return this.state.playing && this.mixer ? stripOf(this.mixer, sel) : null;
  }

  meter(read: (mixer: Mixer) => number, idle = -60) {
    return () => (this.mixer && this.state.playing ? read(this.mixer) : idle);
  }
}
