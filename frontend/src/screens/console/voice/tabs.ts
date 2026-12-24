import type { ChannelState } from "../../../audio/mixer/state";
import { FADER_MIN_DB, type StripState } from "../../../audio/strip/state";

export type Tab = "in" | "gate" | "trans" | "eq" | "deq" | "comp" | "multi" | "sat" | "trem" | "duck" | "geq" | "limiter" | "sends" | "mutes";

type TabEntry = [key: Tab, label: string, lit: boolean];

const gateTab = (state: StripState): TabEntry => ["gate", "Gate", state.gate.on];

const channelTabs = (channel: ChannelState): TabEntry[] => [
  ["sends", "Envois", [...channel.sends, ...channel.aux].some((x) => x > FADER_MIN_DB)],
  ["mutes", "Groupes de mute", channel.mutes.some(Boolean)],
];

export function tabsFor(state: StripState, channel: ChannelState | null): TabEntry[] {
  const { hpf, lpf, delay, trans, eq, deq, comp, multi, sat, trem, duck, geq, limiter } = state;
  return [
    ["in", channel ? "Gain · Filtres" : "Filtres", hpf.on || lpf.on || delay.on],
    ...(channel ? [gateTab(state)] : []),
    ["trans", "Transients", trans.on],
    ["eq", "EQ", eq.on],
    ["deq", "EQ dynamique", deq.on],
    ["comp", "Compresseur", comp.on],
    ["multi", "Multibande", multi.on],
    ["sat", "Saturation", sat.on],
    ["trem", "Trémolo", trem.on],
    ["duck", "Ducker", duck.on],
    ["geq", "GEQ", geq.on],
    ["limiter", "Limiteur", limiter.on],
    ...(channel ? channelTabs(channel) : []),
  ];
}
