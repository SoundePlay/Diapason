import { peakOf } from "./levels";

export const MAX_TRACKS = 64;
const MAX_SAMPLES = 130e6;
const DECODE_BATCH = 4;

type Track = { name: string; data: Float32Array<ArrayBuffer>[] };
type PannedTrack = { data: Float32Array[]; pan: number };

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

function sideGain({ data, pan }: PannedTrack, side: number) {
  if (data.length > 1) return 1;
  return Math.abs(pan) === 1 ? Number(side === (pan + 1) / 2) : Math.SQRT1_2;
}

function sumSide(tracks: PannedTrack[], side: number, length: number) {
  const out = new Float32Array(length);
  for (const track of tracks) {
    const gain = sideGain(track, side);
    const source = track.data[track.data.length > 1 ? side : 0];
    for (let i = 0; i < source.length; i++) out[i] += source[i] * gain;
  }
  return out;
}

export function headroomDb(tracks: PannedTrack[], length: number) {
  const peak = Math.max(...[0, 1].map((side) => peakOf(sumSide(tracks, side, length))));
  return peak > 0.89 ? Math.floor(-1 - 20 * Math.log10(peak)) : 0;
}

async function decodeFile(ctx: BaseAudioContext, file: File, cap: number) {
  try {
    const buffer = await ctx.decodeAudioData(await file.arrayBuffer());
    const data = Array.from({ length: Math.min(2, buffer.numberOfChannels) }, (_, c) => buffer.getChannelData(c).slice(0, cap));
    return { name: trackName(file.name), data, cut: buffer.length > cap };
  } catch {
    return null;
  }
}

async function decodeInBatches(ctx: BaseAudioContext, files: File[]) {
  const cap = samplesPerTrack(Math.min(files.length, MAX_TRACKS));
  const tracks: Track[] = [];
  const skipped: string[] = [];
  let cut = false;
  for (let i = 0; i < files.length; i += DECODE_BATCH) {
    const batch = files.slice(i, i + DECODE_BATCH);
    const decoded = await Promise.all(batch.map((file) => (tracks.length === MAX_TRACKS ? Promise.resolve(null) : decodeFile(ctx, file, cap))));
    decoded.forEach((track, k) => {
      cut ||= !!track?.cut;
      if (track && tracks.length < MAX_TRACKS) tracks.push(track);
      else skipped.push(batch[k].name);
    });
  }
  return { tracks, skipped, cut };
}

function toBuffer(ctx: BaseAudioContext, { data }: Track, length: number) {
  const buffer = ctx.createBuffer(data.length, length, ctx.sampleRate);
  data.forEach((samples, c) => buffer.copyToChannel(samples, c));
  return buffer;
}

export async function decodeTracks(ctx: BaseAudioContext, files: File[]) {
  const sorted = [...files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  const { tracks, skipped, cut } = await decodeInBatches(ctx, sorted);
  const length = Math.max(1, ...tracks.map((t) => t.data[0].length));
  const pans = pairPans(tracks.map((t) => t.name));
  return {
    tracks: tracks.map((t, i) => ({ name: t.name, stereo: t.data.length > 1, pan: pans[i] })),
    mainDb: headroomDb(tracks.map((t, i) => ({ data: t.data, pan: pans[i] })), length),
    buffers: tracks.map((t) => toBuffer(ctx, t, length)),
    seconds: Math.round(length / ctx.sampleRate),
    cut,
    skipped,
  };
}
