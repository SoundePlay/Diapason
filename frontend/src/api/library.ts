export const CATALOGUE_URL = "https://fluffy-oppenheimer-5608.s3.rbx.io.cloud.ovh.net/catalogue.json";

export interface Song {
  title: string;
  tracks: string[];
}

export const songsIn = (list: unknown) =>
  Array.isArray(list)
    ? (list as Partial<Song>[]).filter((s): s is Song => typeof s?.title === "string" && Array.isArray(s.tracks) && s.tracks.every((t) => typeof t === "string"))
    : [];

export const trackUrl = (path: string) => new URL(path.split("/").map(encodeURIComponent).join("/"), CATALOGUE_URL).href;

export async function loadCatalogue() {
  try {
    const response = await fetch(CATALOGUE_URL, { cache: "no-cache" });
    return response.ok ? songsIn(await response.json()) : [];
  } catch {
    return [];
  }
}

async function downloadTrack(path: string) {
  const response = await fetch(trackUrl(path));
  if (!response.ok) throw new Error(`Piste introuvable : ${path}`);
  return new File([await response.blob()], path.slice(path.lastIndexOf("/") + 1));
}

export const downloadSong = ({ tracks }: Song) => Promise.all(tracks.map(downloadTrack));
