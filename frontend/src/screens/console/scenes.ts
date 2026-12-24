import type { MixState } from "../../audio/mixer/state";

const SCENES_KEY = "diapason.scenes";

export function getScenes(): Record<string, MixState> {
  try {
    return JSON.parse(localStorage.getItem(SCENES_KEY) ?? "{}") as Record<string, MixState>;
  } catch {
    return {};
  }
}

export const sameTracks = (a: MixState, b: MixState) =>
  a.channels.length === b.channels.length && a.channels.every((c, i) => c.name === b.channels[i].name);

export function saveScene(slot: number, mix: MixState) {
  const scenes = { ...getScenes(), [slot]: { ...mix, listen: null } };
  localStorage.setItem(SCENES_KEY, JSON.stringify(scenes));
  return scenes;
}
