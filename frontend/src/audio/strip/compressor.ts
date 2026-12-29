import type { CompState, MultiState } from "./state";

export function compModel(c: CompState) {
  const base = {
    thresholdDb: c.thresholdDb,
    ratio: c.ratio,
    attackSec: c.attackSec,
    releaseSec: c.releaseSec,
    kneeDb: c.kneeDb,
    rms: c.rms,
    feedback: false,
    dual: false,
    linearReleaseDbPerSec: 0,
    makeupDb: c.makeupDb,
    mix: c.mix,
    keyed: c.key >= 0,
  };
  switch (c.model) {
    case "16t":
      return { ...base, rms: true, kneeDb: 10, attackSec: 0.015, linearReleaseDbPerSec: 120 };
    case "opto":
      return { ...base, rms: false, kneeDb: 6, feedback: true, dual: true, attackSec: 0.01, releaseSec: 0.06 };
    case "bus":
      return { ...base, rms: false, kneeDb: 2, dual: c.autoRelease, releaseSec: c.autoRelease ? 0.1 : c.releaseSec };
    default:
      return base;
  }
}

export function compCurveDb(x: number, thresholdDb: number, ratio: number, kneeDb: number) {
  const d = x - thresholdDb;
  if (2 * d < -kneeDb) return 0;
  if (kneeDb > 0 && 2 * Math.abs(d) <= kneeDb) return ((1 / ratio - 1) * (d + kneeDb / 2) ** 2) / (2 * kneeDb);
  return (1 / ratio - 1) * d;
}

export function multiBands(m: MultiState) {
  const bands = [
    { thresholdDb: m.lowThrDb, makeupDb: m.lowGainDb, attackSec: 0.02, releaseSec: 0.2 },
    { thresholdDb: m.midThrDb, makeupDb: m.midGainDb, attackSec: 0.01, releaseSec: 0.15 },
    ...(m.four ? [{ thresholdDb: m.hmidThrDb, makeupDb: m.hmidGainDb, attackSec: 0.005, releaseSec: 0.12 }] : []),
    { thresholdDb: m.highThrDb, makeupDb: m.highGainDb, attackSec: 0.003, releaseSec: 0.1 },
  ];
  return bands.map((band) => ({ ...band, ratio: m.ratio, kneeDb: 4, rms: false, feedback: false, dual: false, linearReleaseDbPerSec: 0, mix: 1, keyed: false }));
}
