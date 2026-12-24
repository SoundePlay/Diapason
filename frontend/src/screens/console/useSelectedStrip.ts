import type { DynBandState, EqBandState, StripState } from "../../audio/strip/state";
import type { ChannelStrip } from "../../audio/strip/ChannelStrip";
import { useConsole } from "./context";
import { stripOf, stripStateOf, updateStrip } from "./selection";

type Toggleable = { [K in keyof StripState]: StripState[K] extends { on: boolean } ? K : never }[keyof StripState];

const patchAt = <T>(list: T[], i: number, patch: Partial<T>) => list.map((item, j) => (j === i ? { ...item, ...patch } : item));

export function useSelectedStrip() {
  const { mix, sel, actions, playback } = useConsole();
  const state = stripStateOf(mix, sel);

  const change = (update: (strip: StripState) => StripState) => actions.setMix((m) => updateStrip(m, sel, update));
  const set = <K extends keyof StripState>(key: K, value: StripState[K]) => change((s) => ({ ...s, [key]: value }));
  const patch = <K extends Toggleable>(key: K, values: Partial<StripState[K]>) => change((s) => ({ ...s, [key]: { ...s[key], ...values } }));

  return {
    state,
    change,
    set,
    patch,
    toggle: (key: Toggleable) => change((s) => ({ ...s, [key]: { ...s[key], on: !s[key].on } })),
    setEqBand: (i: number, values: Partial<EqBandState>) => change((s) => ({ ...s, eq: { ...s.eq, bands: patchAt(s.eq.bands, i, values) } })),
    setDeqBand: (i: number, values: Partial<DynBandState>) => change((s) => ({ ...s, deq: { ...s.deq, bands: patchAt(s.deq.bands, i, values) } })),
    setGeqBand: (i: number, gainDb: number) => change((s) => ({ ...s, geq: { ...s.geq, gainsDb: s.geq.gainsDb.map((g, j) => (j === i ? gainDb : g)) } })),
    read: (get: (strip: ChannelStrip) => number, idle = -60) =>
      playback.meter((mixer) => {
        const strip = stripOf(mixer, sel);
        return strip ? get(strip) : idle;
      }, idle),
    readDyn: (inDb: (strip: ChannelStrip) => number, grDb: (strip: ChannelStrip) => number) => () => {
      const strip = playback.strip(sel);
      return strip ? { inDb: inDb(strip), grDb: grDb(strip) } : null;
    },
    liveStrip: () => playback.strip(sel),
  };
}
