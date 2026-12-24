import { useEffect, useState } from "react";

const GESTURE_PAUSE_MS = 700;

export function useBefore(curve: Float32Array, signature: string) {
  const [memory, setMemory] = useState({ signature, curve, settled: curve, before: curve });
  if (memory.signature !== signature) setMemory({ signature, curve, settled: memory.settled, before: memory.settled });

  useEffect(() => {
    const timer = setTimeout(() => setMemory((m) => ({ ...m, settled: m.curve })), GESTURE_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [signature]);

  return memory.before;
}
