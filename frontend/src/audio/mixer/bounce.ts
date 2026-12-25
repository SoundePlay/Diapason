import { peakOf } from "../levels";
import { encodeWav } from "../wav";
import { loadWorklets } from "../worklets";
import { Mixer } from "./Mixer";
import type { MixState } from "./state";

const RATE = 48000;
const LEAD_SEC = 0.2;

export async function bounce(mix: MixState, buffers: AudioBuffer[], shifts: number[]) {
  const lead = Math.round(LEAD_SEC * RATE);
  const ctx = new OfflineAudioContext(2, lead + Math.round(buffers[0].duration * RATE), RATE);
  await loadWorklets(ctx);
  new Mixer(ctx, { ...mix, listen: null }).play(buffers, 0, shifts, LEAD_SEC);
  const out = await ctx.startRendering();
  const channels = [0, 1].map((c) => out.getChannelData(c).subarray(lead));
  return { wav: encodeWav(channels, RATE), clipped: channels.some((samples) => peakOf(samples) > 1) };
}
