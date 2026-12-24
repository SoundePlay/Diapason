export const MAX_TRACKS = 64;
const MAX_SAMPLES = 130e6;

export const trackName = (file: string) => {
  const base = file.replace(/\.[^.]+$/, "");
  return base.replace(/^\d+[\s._-]*/, "").replace(/_/g, " ").trim() || base;
};

export const pairPans = (names: string[]) =>
  names.map((name) => {
    const m = /^(.*?)(Left|Right|L|R)$/.exec(name);
    if (!m) return 0;
    const other = { Left: "Right", Right: "Left", L: "R", R: "L" }[m[2] as "L"];
    return names.includes(m[1] + other) ? (m[2].startsWith("L") ? -1 : 1) : 0;
  });

export const samplesPerTrack = (n: number) => Math.floor(MAX_SAMPLES / n);

export function headroomDb(tracks: { data: Float32Array[]; pan: number }[], length: number) {
  const sum = [new Float32Array(length), new Float32Array(length)];
  for (const { data, pan } of tracks) {
    sum.forEach((out, side) => {
      const gain = data.length > 1 ? 1 : Math.abs(pan) === 1 ? Number(side === (pan + 1) / 2) : Math.SQRT1_2;
      const src = data[data.length > 1 ? side : 0];
      for (let i = 0; i < src.length; i++) out[i] += src[i] * gain;
    });
  }
  let peak = 0;
  for (const side of sum) for (const v of side) peak = Math.max(peak, Math.abs(v));
  return peak > 0.89 ? Math.floor(-1 - 20 * Math.log10(peak)) : 0;
}

export async function decodeTracks(ctx: BaseAudioContext, files: File[]) {
  const sorted = [...files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  const cap = samplesPerTrack(Math.min(sorted.length, MAX_TRACKS));
  const tracks: { name: string; data: Float32Array<ArrayBuffer>[] }[] = [];
  const skipped: string[] = [];
  let cut = false;
  for (let i = 0; i < sorted.length; i += 4) {
    const batch = sorted.slice(i, i + 4);
    const decoded = await Promise.all(
      batch.map(async (file) => {
        if (tracks.length === MAX_TRACKS) return null;
        try {
          const buf = await ctx.decodeAudioData(await file.arrayBuffer());
          const data = Array.from({ length: Math.min(2, buf.numberOfChannels) }, (_, c) => buf.getChannelData(c).slice(0, cap));
          cut ||= buf.length > cap;
          return { name: trackName(file.name), data };
        } catch {
          return null;
        }
      }),
    );
    decoded.forEach((track, k) => {
      if (track && tracks.length < MAX_TRACKS) tracks.push(track);
      else skipped.push(batch[k].name);
    });
  }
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
