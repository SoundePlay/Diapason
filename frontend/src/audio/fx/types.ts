export type FxType = "hall" | "plate" | "room" | "gated" | "delay" | "pingpong" | "chorus" | "flanger" | "phaser" | "sub" | "empty";

export interface FxParams {
  decaySec: number;
  preDelayMs: number;
  dampHz: number;
  timeMs: number;
  feedback: number;
  rateHz: number;
  depth: number;
}

const params = (values: Partial<FxParams>): FxParams => ({ decaySec: 1.5, preDelayMs: 0, dampHz: 8000, timeMs: 400, feedback: 0.3, rateHz: 0.5, depth: 0.5, ...values });

export const FX_TYPES: Record<FxType, { label: string; params: (keyof FxParams)[]; defaults: FxParams }> = {
  hall: { label: "Reverb Hall", params: ["decaySec", "preDelayMs", "dampHz"], defaults: params({ decaySec: 2.4, preDelayMs: 30, dampHz: 6000 }) },
  plate: { label: "Reverb Plate", params: ["decaySec", "preDelayMs", "dampHz"], defaults: params({ decaySec: 1.6, preDelayMs: 10, dampHz: 9000 }) },
  room: { label: "Reverb Room", params: ["decaySec", "preDelayMs", "dampHz"], defaults: params({ decaySec: 0.7, preDelayMs: 5, dampHz: 5000 }) },
  gated: { label: "Gated Reverb", params: ["decaySec", "preDelayMs", "dampHz"], defaults: params({ decaySec: 0.35, preDelayMs: 0, dampHz: 8000 }) },
  delay: { label: "Delay", params: ["timeMs", "feedback", "dampHz"], defaults: params({ timeMs: 600, feedback: 0.35, dampHz: 5000 }) },
  pingpong: { label: "Ping-pong", params: ["timeMs", "feedback", "dampHz"], defaults: params({ timeMs: 300, feedback: 0.4, dampHz: 5000 }) },
  chorus: { label: "Chorus", params: ["rateHz", "depth"], defaults: params({ rateHz: 0.8, depth: 0.5 }) },
  flanger: { label: "Flanger", params: ["rateHz", "depth", "feedback"], defaults: params({ rateHz: 0.25, depth: 0.7, feedback: 0.5 }) },
  phaser: { label: "Phaser", params: ["rateHz", "depth"], defaults: params({ rateHz: 0.4, depth: 0.8 }) },
  sub: { label: "Sub Harmonics", params: ["depth"], defaults: params({ depth: 0.5 }) },
  empty: { label: "Rack vide", params: [], defaults: params({}) },
};

export const isReverb = (type: FxType) => type === "hall" || type === "plate" || type === "room" || type === "gated";
