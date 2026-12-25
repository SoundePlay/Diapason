import { RATE } from "../audio/master";

export interface StudioFont {
  name: string;
  added?: boolean;
  presets: { bank: number; program: number; name: string }[];
}

export interface Instrument {
  soundfont: string;
  bank: number;
  program: number;
}

export interface StemRequest extends Instrument {
  drums: boolean;
  bpm: number;
  notes: { pitch: number; step: number; steps: number; velocity: number }[];
}

export const presetName = (fonts: StudioFont[], { soundfont, bank, program }: Instrument) =>
  fonts.find((f) => f.name === soundfont)?.presets.find((p) => p.bank === bank && p.program === program)?.name ?? "Instrument";

const KEPT = 40;
const stems = new Map<string, Promise<AudioBuffer>>();

export async function studioFonts(): Promise<StudioFont[] | null> {
  try {
    const response = await fetch("/api/sounds");
    return response.ok && response.headers.get("content-type")?.includes("json") ? ((await response.json()) as StudioFont[]) : null;
  } catch {
    return null;
  }
}

async function changeBanks(method: string, name: string, body?: File) {
  const response = await fetch(`/api/sounds/${encodeURIComponent(name)}`, { method, body });
  if (!response.ok) throw new Error(await response.text());
  stems.clear();
  return (await response.json()) as StudioFont[];
}

export const addSoundfont = (file: File) => changeBanks("PUT", file.name, file);
export const removeSoundfont = (name: string) => changeBanks("DELETE", name);

async function render(body: string) {
  const response = await fetch("/api/stem", { method: "POST", headers: { "content-type": "application/json" }, body });
  if (!response.ok) throw new Error(await response.text());
  return new OfflineAudioContext(2, 1, RATE).decodeAudioData(await response.arrayBuffer());
}

export function studioStem(request: StemRequest) {
  const body = JSON.stringify(request);
  let stem = stems.get(body);
  if (!stem) {
    stem = render(body);
    stem.catch(() => stems.delete(body));
    stems.set(body, stem);
    if (stems.size > KEPT) stems.delete(stems.keys().next().value!);
  }
  return stem;
}
