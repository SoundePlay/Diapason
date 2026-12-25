import { HUM_RATE } from "../../audio/hum/track";
import { RATE } from "../../audio/master";

export const MAX_SECONDS = 180;

export async function decodeHum(file: File) {
  const voice = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await file.arrayBuffer());
  if (voice.duration > MAX_SECONDS) throw new RangeError("too long");
  const ctx = new OfflineAudioContext(1, Math.ceil(voice.duration * HUM_RATE), HUM_RATE);
  const source = new AudioBufferSourceNode(ctx, { buffer: voice });
  source.connect(ctx.destination);
  source.start();
  const hum = (await ctx.startRendering()).getChannelData(0);
  const channels = [0, 1].map((c) => voice.getChannelData(Math.min(c, voice.numberOfChannels - 1)));
  return { channels, hum };
}
