import { useState } from "react";
import type { MixState } from "../../audio/mixer/state";
import { getScenes, saveScene } from "./scenes";
import { revive } from "./store";

export function useScenes(mix: MixState, setMix: (mix: MixState) => void) {
  const [scenes, setScenes] = useState(getScenes);
  const [storing, setStoring] = useState(false);

  function press(slot: number) {
    const scene = scenes[slot];
    if (storing) setScenes(saveScene(slot, mix));
    else if (scene) setMix({ ...revive(scene, mix), afl: scene.afl, listen: null });
    setStoring(false);
  }

  return { scenes, storing, press, toggleStoring: () => setStoring(!storing) };
}

export type SceneControls = ReturnType<typeof useScenes>;
