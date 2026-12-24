import { useEffect, useState } from "react";
import type { Voice } from "../../audio/voices";
import { VoiceSlot } from "./VoiceSlot";

export function useVoicePlayer<Mode extends string, V extends Voice = Voice>() {
  const [slot] = useState(() => new VoiceSlot<Mode, V>());
  const [mode, setMode] = useState<Mode | null>(null);

  useEffect(() => () => slot.stop(), [slot]);

  function play(next: Mode, voice: V) {
    slot.play(next, voice);
    setMode(next);
  }

  function stop() {
    slot.stop();
    setMode(null);
  }

  function release(voice: V) {
    if (slot.holds(voice)) stop();
  }

  return { mode, play, stop, release, withVoice: slot.withVoice.bind(slot) };
}
