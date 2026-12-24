import { useEffect, useState } from "react";
import { AudioEngine } from "./AudioEngine";

export function useAudioEngine(): AudioEngine {
  const [engine] = useState(() => new AudioEngine());
  useEffect(() => () => engine.dispose(), [engine]);
  return engine;
}
