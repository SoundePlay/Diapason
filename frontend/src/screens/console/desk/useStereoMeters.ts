import type { Mixer } from "../../../audio/mixer/Mixer";
import { useConsole } from "../context";

export function useStereoMeters(bus: (mixer: Mixer) => Mixer["main"]) {
  const { playback } = useConsole();
  return ["L", "R"].map((label, side) => ({ label, read: playback.meter((m) => bus(m).peaksDb[side]) }));
}
