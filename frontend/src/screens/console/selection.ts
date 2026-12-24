import type { Mixer } from "../../audio/mixer/Mixer";
import type { MixBusState, MixState } from "../../audio/mixer/state";
import type { ChannelStrip } from "../../audio/strip/ChannelStrip";
import { DEFAULT_STRIP, type StripState } from "../../audio/strip/state";

export type Sel = number | "main" | `g${number}` | `fx${number}` | `a${number}`;

const indexAfter = (sel: Sel, prefix: "g" | "fx" | "a") => (typeof sel === "string" && sel.startsWith(prefix) ? Number(sel.slice(prefix.length)) : null);

export const groupOf = (sel: Sel) => indexAfter(sel, "g");
export const fxOf = (sel: Sel) => indexAfter(sel, "fx");
export const auxOf = (sel: Sel) => indexAfter(sel, "a");

function pickBus<T>(sel: Sel, buses: { main: T; groups: T[]; aux: T[]; fx: T[] }): T | null {
  const group = groupOf(sel);
  const aux = auxOf(sel);
  const fx = fxOf(sel);
  if (sel === "main") return buses.main;
  if (group !== null) return buses.groups[group];
  if (aux !== null) return buses.aux[aux];
  return fx !== null ? buses.fx[fx] : null;
}

const busOf = (mix: MixState, sel: Sel) => pickBus<MixBusState>(sel, mix);

export const stripStateOf = (mix: MixState, sel: Sel): StripState => (typeof sel === "number" ? mix.channels[sel].strip : (busOf(mix, sel)?.strip ?? DEFAULT_STRIP));

export const nameOf = (mix: MixState, sel: Sel) => (typeof sel === "number" ? mix.channels[sel].name : busOf(mix, sel)!.name);

export function stripOf(mixer: Mixer, sel: Sel): ChannelStrip | null {
  if (typeof sel === "number") return mixer.strips[sel];
  return pickBus(sel, { main: mixer.main, groups: mixer.groups, aux: mixer.auxes, fx: mixer.fxReturns })?.proc ?? null;
}

export function updateStrip(mix: MixState, sel: Sel, update: (strip: StripState) => StripState): MixState {
  const apply = <T extends { strip: StripState }>(item: T) => ({ ...item, strip: update(item.strip) });
  const applyAt = <T extends { strip: StripState }>(list: T[], i: number | null) => list.map((item, j) => (j === i ? apply(item) : item));
  if (typeof sel === "number") return { ...mix, channels: applyAt(mix.channels, sel) };
  if (sel === "main") return { ...mix, main: apply(mix.main) };
  return { ...mix, groups: applyAt(mix.groups, groupOf(sel)), aux: applyAt(mix.aux, auxOf(sel)), fx: applyAt(mix.fx, fxOf(sel)) };
}

export function listenName(mix: MixState) {
  const target = mix.listen;
  if (typeof target === "number") return mix.channels[target].name;
  if (!target) return null;
  if (target.startsWith("fx")) return mix.fx[Number(target.slice(2))].name;
  return (target.startsWith("a") ? mix.aux : mix.groups)[Number(target.slice(1))].name;
}
