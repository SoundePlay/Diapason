const CATALOGUE_URL = "/library/catalogue.json";

export interface Song {
  title: string;
  tracks: string[];
}

export const songsIn = (list: unknown) =>
  Array.isArray(list)
    ? (list as Partial<Song>[]).filter((s): s is Song => typeof s?.title === "string" && Array.isArray(s.tracks) && s.tracks.length > 0 && s.tracks.every((t) => typeof t === "string"))
    : [];

export const trackUrl = (path: string) => `/library/${path.split("/").map(encodeURIComponent).join("/")}`;

const folderOf = ({ tracks }: Song) => tracks[0].slice(0, tracks[0].lastIndexOf("/"));

export function openFolder(songs: Song[], path: string) {
  const inside = path && `${path}/`;
  const below = songs.map(folderOf).filter((folder) => folder !== path && folder.startsWith(inside));
  return { folders: [...new Set(below.map((folder) => folder.slice(inside.length).split("/")[0]))], song: songs.find((s) => folderOf(s) === path) };
}

export async function loadCatalogue() {
  const response = await fetch(CATALOGUE_URL);
  if (!response.ok) throw new Error(await response.text());
  return songsIn(await response.json().catch(() => null));
}

export interface Excerpt {
  start: number;
  seconds: number;
}

export const isWav = (path: string) => /\.wav$/i.test(path);

const HEAD_BYTES = 65536;

export function wavLayout(head: Uint8Array) {
  const view = new DataView(head.buffer, head.byteOffset, head.byteLength);
  const tag = (at: number) => String.fromCharCode(...head.subarray(at, at + 4));
  if (head.length < 12 || tag(0) !== "RIFF" || tag(8) !== "WAVE") return null;
  let fmt: Uint8Array<ArrayBuffer> | undefined;
  let byteRate = 0;
  let blockAlign = 0;
  for (let at = 12; at + 8 <= head.length; ) {
    const size = view.getUint32(at + 4, true);
    const end = at + 8 + size + (size % 2);
    if (tag(at) === "data") return fmt && byteRate && blockAlign ? { fmt, byteRate, blockAlign, dataAt: at + 8, dataSize: size } : null;
    if (tag(at) === "fmt " && size >= 16 && end <= head.length) {
      fmt = new Uint8Array(head.subarray(at, end));
      byteRate = view.getUint32(at + 16, true);
      blockAlign = view.getUint16(at + 20, true);
    }
    at = end;
  }
  return null;
}

type Wav = NonNullable<ReturnType<typeof wavLayout>> & { total: number };

const dataLength = ({ dataAt, dataSize, total }: Wav) => Math.min(dataSize || total, total - dataAt);

export const wavSeconds = (wav: Wav) => dataLength(wav) / wav.byteRate;

export function excerptRange(wav: Wav, { start, seconds }: Excerpt) {
  const { byteRate, blockAlign, dataAt } = wav;
  const at = (time: number) => dataAt + Math.floor(Math.min(time * byteRate, dataLength(wav)) / blockAlign) * blockAlign;
  return [at(start), at(start + seconds)];
}

export function wavHeader(fmt: Uint8Array<ArrayBuffer>, length: number) {
  const chunk = (name: string, size: number) => {
    const bytes = new Uint8Array(8);
    bytes.set([...name].map((c) => c.charCodeAt(0)));
    new DataView(bytes.buffer).setUint32(4, size, true);
    return bytes;
  };
  return new Blob([chunk("RIFF", 4 + fmt.length + 8 + length), "WAVE", fmt, chunk("data", length)]);
}

const fetchBytes = (path: string, from: number, to: number) => fetch(trackUrl(path), { headers: { range: `bytes=${from}-${to - 1}` } });

export async function readWav(path: string): Promise<Wav | null> {
  const response = await fetchBytes(path, 0, HEAD_BYTES);
  const total = Number(response.headers.get("content-range")?.split("/")[1]);
  if (response.status !== 206 || !total) {
    void response.body?.cancel();
    return null;
  }
  const layout = wavLayout(new Uint8Array(await response.arrayBuffer()));
  return layout && { ...layout, total };
}

async function trackParts(path: string, excerpt?: Excerpt) {
  const wav = excerpt && (await readWav(path));
  const [from, to] = wav ? excerptRange(wav, excerpt) : [0, 0];
  if (wav && to <= from) throw new Error(`Le morceau est plus court que ${Math.round(excerpt.start / 60)} min.`);
  const response = wav ? await fetchBytes(path, from, to) : await fetch(trackUrl(path));
  if (!response.ok) throw new Error(`Piste introuvable : ${path}`);
  const data = await response.blob();
  return wav ? [wavHeader(wav.fmt, data.size), data] : [data];
}

async function downloadTrack(path: string, excerpt?: Excerpt) {
  return new File(await trackParts(path, excerpt), path.slice(path.lastIndexOf("/") + 1));
}

export function downloadSong({ tracks }: Song, excerpt: Excerpt) {
  const part = tracks.every(isWav) ? excerpt : undefined;
  return Promise.all(tracks.map((track) => downloadTrack(track, part))).catch((e: Error) => {
    throw e instanceof TypeError ? new Error("Téléchargement interrompu : vérifie ta connexion ou choisis un extrait plus court.") : e;
  });
}
