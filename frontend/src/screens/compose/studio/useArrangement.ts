import { useEffect, useState } from "react";
import { arrange, type Setup } from "./arrange";

const SETTLE_MS = 200;

export function useArrangement({ fonts, take, score, from, bpm, origin, pattern, kit, melody, tracks, voiceTune }: Setup) {
  const [result, setResult] = useState<Awaited<ReturnType<typeof arrange>> | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    const wait = setTimeout(() => {
      arrange({ fonts, take, score, from, bpm, origin, pattern, kit, melody, tracks, voiceTune }).then(
        (done) => {
          if (!live) return;
          setResult(done);
          setError("");
        },
        (failure: Error) => live && setError(failure.message),
      );
    }, SETTLE_MS);
    return () => {
      live = false;
      clearTimeout(wait);
    };
  }, [fonts, take, score, from, bpm, origin, pattern, kit, melody, tracks, voiceTune]);
  return { result, error };
}
