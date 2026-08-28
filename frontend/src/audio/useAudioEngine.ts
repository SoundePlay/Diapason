import { useEffect, useRef } from "react";
import { AudioEngine } from "./AudioEngine";

/** One AudioEngine instance per component tree, disposed on unmount. */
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
