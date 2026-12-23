// The user's own multitrack (e.g. a Cambridge-MT folder, unzipped): decoded in
// the browser, nothing is uploaded.

export const MAX_TRACKS = 64;
/** Decoded audio kept in memory, all tracks together (float samples, ~520 MB).
 * ponytail: longer songs are cut; stream from disk if full songs are needed. */
const MAX_SAMPLES = 130e6;

/** "03_SnareTop.wav" -> "SnareTop" */
export const trackName = (file: string) => {
  const base = file.replace(/\.[^.]+$/, "");
  return base.replace(/^\d+[\s._-]*/, "").replace(/_/g, " ").trim() || base;
};

/** Hard left / right for tracks that come as a pair ("OH L" + "OH R"), else centre. */
export const pairPans = (names: string[]) =>
  names.map((name) => {
    const m = /^(.*?)(Left|Right|L|R)$/.exec(name);
    if (!m) return 0;
    const other = { Left: "Right", Right: "Left", L: "R", R: "L" }[m[2] as "L"];
    return names.includes(m[1] + other) ? (m[2].startsWith("L") ? -1 : 1) : 0;
  });

/** How many samples each of `n` tracks may keep. */
export const samplesPerTrack = (n: number) => Math.floor(MAX_SAMPLES / n);

/** How far Main must come down so the plain sum of the tracks doesn't clip, dB. */
export function headroomDb(tracks: { data: Float32Array[]; pan: number }[], length: number) {
  const sum = [new Float32Array(length), new Float32Array(length)];
  for (const { data, pan } of tracks) {
    sum.forEach((out, side) => {
      // Same law as the desk's panner: mono is -3 dB per side at centre, stereo passes through.
      const gain = data.length > 1 ? 1 : Math.abs(pan) === 1 ? Number(side === (pan + 1) / 2) : Math.SQRT1_2;
      const src = data[data.length > 1 ? side : 0];
      for (let i = 0; i < src.length; i++) out[i] += src[i] * gain;
    });
  }
  let peak = 0;
  for (const side of sum) for (const v of side) peak = Math.max(peak, Math.abs(v));
  return peak > 0.89 ? Math.floor(-1 - 20 * Math.log10(peak)) : 0;
}

export async function decodeTracks(ctx: AudioContext, files: File[]) {
  const sorted = [...files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  const cap = samplesPerTrack(Math.min(sorted.length, MAX_TRACKS));
  const tracks: { name: string; data: Float32Array<ArrayBuffer>[] }[] = [];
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
      const data = Array.from({ length: Math.min(2, buf.numberOfChannels) }, (_, c) => buf.getChannelData(c).slice(0, cap));
      cut ||= buf.length > cap;
      tracks.push({ name: trackName(file.name), data });
    } catch {
      skipped.push(file.name);
    }
  }
  // Same length for all, or each track would loop on its own and drift.
  const length = Math.max(1, ...tracks.map((t) => t.data[0].length));
  const buffers = tracks.map((t) => {
    const b = ctx.createBuffer(t.data.length, length, ctx.sampleRate);
    t.data.forEach((d, c) => b.copyToChannel(d, c));
    return b;
  });
  const pans = pairPans(tracks.map((t) => t.name));
  return {
    tracks: tracks.map((t, i) => ({ name: t.name, stereo: t.data.length > 1, pan: pans[i] })),
    mainDb: headroomDb(
      tracks.map((t, i) => ({ data: t.data, pan: pans[i] })),
      length,
    ),
    buffers,
    seconds: Math.round(length / ctx.sampleRate),
    cut,
    skipped,
  };
}
