import { ChannelStrip } from "../strip/ChannelStrip";
import { FADER_MIN_DB } from "../strip/state";
import type { Bus } from "./Bus";
import { sendGain } from "./state";

type Send = { gain: GainNode; post: boolean };

export class AuxSends {
  private readonly sends: (Send | undefined)[][];

  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly strips: ChannelStrip[],
    private readonly buses: Bus[],
  ) {
    this.sends = strips.map(() => []);
  }

  private tap(channel: number, post: boolean) {
    return post ? this.strips[channel].postFader : this.strips[channel].preFader;
  }

  private connect(channel: number, aux: number, post: boolean): Send {
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    this.tap(channel, post).connect(gain).connect(this.buses[aux].input);
    return { gain, post };
  }

  private move(send: Send, channel: number, post: boolean) {
    if (send.post === post) return;
    this.tap(channel, send.post).disconnect(send.gain);
    this.tap(channel, post).connect(send.gain);
    send.post = post;
  }

  set(channel: number, aux: number, { db, post, muted }: { db: number; post: boolean; muted: boolean }, t: number) {
    if (!this.sends[channel][aux] && db <= FADER_MIN_DB) return;
    const send = (this.sends[channel][aux] ??= this.connect(channel, aux, post));
    this.move(send, channel, post);
    send.gain.gain.setTargetAtTime(!post && muted ? 0 : sendGain(db), t, 0.01);
  }
}
