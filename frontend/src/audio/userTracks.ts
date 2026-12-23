// The user's own multitrack (e.g. a Cambridge-MT folder, unzipped): decoded in
// the browser, nothing is uploaded.

export const MAX_TRACKS = 24;
/** Decoded audio kept in memory, all tracks together (float samples, ~320 MB).
 * ponytail: longer songs are cut; stream from disk if full songs are needed. */
const MAX_SAMPLES = 80e6;

/** "03_SnareTop.wav" -> "SnareTop" */
export const trackName = (file: string) => {
  const base = file.replace(/\.[^.]+$/, "");
  return base.replace(/^\d+[\s._-]*/, "").replace(/_/g, " ").trim() || base;
};

/** How many samples each of `n` tracks may keep. */
export const samplesPerTrack = (n: number) => Math.floor(MAX_SAMPLES / n);

export async function decodeTracks(ctx: AudioContext, files: File[]) {
  const sorted = [...files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  const cap = samplesPerTrack(Math.min(sorted.length, MAX_TRACKS));
  const tracks: { name: string; data: Float32Array<ArrayBuffer> }[] = [];
  const skipped: string[] = [];
  let cut = false;
  for (const file of sorted) {
    if (tracks.length === MAX_TRACKS) {
      skipped.push(file.name);
      continue;
    }
    try {
      // One at a time, so only one full-length file is ever in memory.
      const buf = await ctx.decodeAudioData(await file.arrayBuffer());
      // ponytail: channels are mono like the desk's; a stereo file is summed.
      const data = buf.getChannelData(0).slice(0, cap);
      if (buf.numberOfChannels > 1) {
        const right = buf.getChannelData(1);
        for (let i = 0; i < data.length; i++) data[i] = (data[i] + right[i]) / 2;
      }
      cut ||= buf.length > cap;
      tracks.push({ name: trackName(file.name), data });
    } catch {
      skipped.push(file.name);
    }
  }
  // Same length for all, or each track would loop on its own and drift.
  const length = Math.max(1, ...tracks.map((t) => t.data.length));
  const buffers = tracks.map((t) => {
    const b = ctx.createBuffer(1, length, ctx.sampleRate);
    b.copyToChannel(t.data, 0);
    return b;
  });
  return { names: tracks.map((t) => t.name), buffers, seconds: Math.round(length / ctx.sampleRate), cut, skipped };
}
