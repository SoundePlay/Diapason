import { useEffect, useRef } from "react";
import { AudioEngine } from "./AudioEngine";

export function useAudioEngine(): AudioEngine {
  const ref = useRef<AudioEngine | null>(null);
  if (!ref.current) {
    ref.current = new AudioEngine();
  }
  useEffect(() => {
    const engine = ref.current!;
    return () => engine.dispose();
  }, []);
  return ref.current;
}
