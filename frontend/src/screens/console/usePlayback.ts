import { useEffect, useState } from "react";
import type { MixState } from "../../audio/mixer/state";
import { useAudioEngine } from "../../audio/useAudioEngine";
import { IDLE_PLAYBACK, Playback } from "./Playback";
import type { Sel } from "./selection";

export function usePlayback(mix: MixState, sel: Sel) {
  const engine = useAudioEngine();
  const [state, setState] = useState(IDLE_PLAYBACK);
  const [playback] = useState(() => new Playback(engine, setState));

  useEffect(() => playback.apply(mix), [playback, mix]);
  useEffect(() => () => playback.stop(), [playback]);
  useEffect(() => playback.probe(sel));

  return { playback, ...state };
}
