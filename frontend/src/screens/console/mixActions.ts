import { useMemo, type Dispatch, type SetStateAction } from "react";
import type { AuxState, BusState, ChannelState, FxState, Listen, MixState } from "../../audio/mixer/state";

const patchAt = <T,>(list: T[], i: number, patch: NoInfer<Partial<T>>) => list.map((item, j) => (j === i ? { ...item, ...patch } : item));

function createMixActions(setMix: Dispatch<SetStateAction<MixState>>) {
  return {
    setMix,
    patch: (patch: Partial<MixState>) => setMix((m) => ({ ...m, ...patch })),
    setChannel: (i: number, patch: Partial<ChannelState>) => setMix((m) => ({ ...m, channels: patchAt(m.channels, i, patch) })),
    setGroup: (i: number, patch: Partial<BusState>) => setMix((m) => ({ ...m, groups: patchAt(m.groups, i, patch) })),
    setDca: (i: number, patch: Partial<BusState>) => setMix((m) => ({ ...m, dcas: patchAt(m.dcas, i, patch) })),
    setAux: (i: number, patch: Partial<AuxState>) => setMix((m) => ({ ...m, aux: patchAt(m.aux, i, patch) })),
    setFx: (i: number, patch: Partial<FxState>) => setMix((m) => ({ ...m, fx: patchAt(m.fx, i, patch) })),
    setMain: (patch: Partial<BusState>) => setMix((m) => ({ ...m, main: { ...m.main, ...patch } })),
    toggleMuteGroup: (group: number) => setMix((m) => ({ ...m, muteGroups: m.muteGroups.map((on, j) => (j === group ? !on : on)) })),
    toggleListen: (target: Listen) => setMix((m) => ({ ...m, listen: m.listen === target ? null : target })),
  };
}

export type MixActions = ReturnType<typeof createMixActions>;

export const useMixActions = (setMix: Dispatch<SetStateAction<MixState>>) => useMemo(() => createMixActions(setMix), [setMix]);
