import type { FxParams, FxType } from "../fx/types";
import { dbToGain } from "../levels";
import { FADER_MIN_DB, type StripState } from "../strip/state";

export type Route = "lr" | "g1" | "g2";
export type Listen = number | `g${number}` | `fx${number}` | `a${number}`;

export interface ChannelState {
  name: string;
  strip: StripState;
  route: Route;
  mute: boolean;
  solo: boolean;
  dcas: boolean[];
  sends: number[];
  aux: number[];
  mutes: boolean[];
  stereo?: boolean;
}

export interface BusState {
  name: string;
  faderDb: number;
  mute: boolean;
}

export interface MixBusState extends BusState {
  strip: StripState;
}

export interface AuxState extends MixBusState {
  post: boolean;
}

export interface FxState extends MixBusState {
  type: FxType;
  params: FxParams;
}

export interface MixState {
  channels: ChannelState[];
  groups: MixBusState[];
  dcas: BusState[];
  fx: FxState[];
  aux: AuxState[];
  muteGroups: boolean[];
  main: MixBusState;
  listen?: Listen | null;
  afl?: boolean;
}

export const groupIndex = (route: "g1" | "g2") => (route === "g1" ? 0 : 1);

export function isMuted(mix: MixState, i: number): boolean {
  const c = mix.channels[i];
  return c.mute || c.mutes.some((on, g) => on && mix.muteGroups[g]) || mix.dcas.some((d, k) => c.dcas[k] && d.mute);
}

export function effectiveFaderDb(mix: MixState, i: number): number {
  const c = mix.channels[i];
  const dcas = mix.dcas.filter((_, d) => c.dcas[d]);
  const soloedOut = !c.solo && mix.channels.some((ch) => ch.solo);
  const closed = (b: { faderDb: number }) => b.faderDb <= FADER_MIN_DB;
  if (isMuted(mix, i) || soloedOut || closed(c.strip) || dcas.some(closed)) return FADER_MIN_DB;
  return c.strip.faderDb + dcas.reduce((sum, d) => sum + d.faderDb, 0);
}

export const sendGain = (db: number) => (db <= FADER_MIN_DB ? 0 : dbToGain(db));
export const busGain = (b: BusState) => (b.mute ? 0 : sendGain(b.faderDb));
