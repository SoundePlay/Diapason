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

async function downloadTrack(path: string) {
  const response = await fetch(trackUrl(path));
  if (!response.ok) throw new Error(`Piste introuvable : ${path}`);
  return new File([await response.blob()], path.slice(path.lastIndexOf("/") + 1));
}

export const downloadSong = ({ tracks }: Song) => Promise.all(tracks.map(downloadTrack));
