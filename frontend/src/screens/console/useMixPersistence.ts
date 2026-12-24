import { useEffect } from "react";
import type { MixState } from "../../audio/mixer/state";
import type { PendingSave } from "./PendingSave";
import { saveMix, type Source } from "./store";

export function useMixPersistence(pending: PendingSave, mix: MixState, source: Source, paused: boolean) {
  useEffect(() => {
    if (paused) return;
    return pending.schedule(() => saveMix(source, mix));
  }, [pending, mix, source, paused]);

  useEffect(() => {
    window.addEventListener("pagehide", pending.flush);
    return () => {
      window.removeEventListener("pagehide", pending.flush);
      pending.flush();
    };
  }, [pending]);
}
