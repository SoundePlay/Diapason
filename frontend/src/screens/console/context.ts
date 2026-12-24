import { createContext, useContext } from "react";
import type { MixState } from "../../audio/mixer/state";
import type { MixActions } from "./mixActions";
import type { Playback } from "./Playback";
import type { Sel } from "./selection";

export interface ConsoleValue {
  mix: MixState;
  actions: MixActions;
  sel: Sel;
  pick: (sel: Sel) => void;
  phone: boolean;
  own: boolean;
  playback: Playback;
  solo: number | null;
}

export const ConsoleContext = createContext<ConsoleValue | null>(null);

export function useConsole() {
  const value = useContext(ConsoleContext);
  if (!value) throw new Error("useConsole() outside the console");
  return value;
}
