import { FX_TYPES } from "../../../audio/fx/types";
import type { MixState } from "../../../audio/mixer/state";
import { COMP_MODELS } from "../../../audio/strip/state";
import { clamp } from "../format";
import { sameTracks } from "../scenes";
import { revive } from "../store";

const BAND_TYPES = ["lowshelf", "peaking", "highshelf", "lowpass", "highpass", "bandpass", "notch", "allpass"];
const ALLOWED: Record<string, string[]> = {
  route: ["lr", "g1", "g2"],
  model: Object.keys(COMP_MODELS),
  type: [...Object.keys(FX_TYPES), ...BAND_TYPES],
};
const DB_LISTS = ["gainsDb", "sends", "aux"];

const safeDb = (v: number) => clamp(v, -90, 30);

function check(key: string, value: unknown): unknown {
  if (key in ALLOWED) return ALLOWED[key].includes(value as string) ? value : undefined;
  if (DB_LISTS.includes(key) && Array.isArray(value)) return value.map((v: unknown) => (typeof v === "number" ? safeDb(v) : v));
  if (typeof value !== "number") return value;
  if (!Number.isFinite(value)) return undefined;
  if (key === "feedback") return clamp(value, 0, 0.95);
  if (key === "rangeDb") return clamp(value, 0, 80);
  return key.endsWith("Db") ? safeDb(value) : value;
}

export const settingsFile = (mix: MixState) =>
  new Blob([JSON.stringify({ app: "diapason", mix: { ...mix, listen: null } }, null, 2)], { type: "application/json" });

function parse(text: string) {
  try {
    return JSON.parse(text, check) as { app?: string; mix?: MixState } | null;
  } catch {
    return null;
  }
}

export function readSettings(text: string, current: MixState): MixState {
  const file = parse(text);
  const saved = file?.mix;
  if (file?.app !== "diapason" || !Array.isArray(saved?.channels)) throw new Error("Ce fichier n'est pas un réglage Diapason.");
  if (!sameTracks(saved, current)) {
    throw new Error(`Ces réglages vont avec d'autres pistes : ${saved.channels.map((c) => c?.name).join(", ")}.`);
  }
  const next = revive(saved, current);
  return {
    ...next,
    channels: next.channels.map((channel, i) => ({ ...channel, name: current.channels[i].name, stereo: current.channels[i].stereo })),
    afl: !!saved.afl,
    listen: null,
  };
}
