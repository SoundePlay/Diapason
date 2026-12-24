import { Processor, dbToLinear, flushLevel, follow, peakAt, scaleFrame } from "./shared.js";

const coefficient = (sec) => Math.exp(-1 / (sampleRate * Math.max(sec, 0.0005)));

const settings = (p) => ({
  threshold: dbToLinear(p.thresholdDb),
  floor: dbToLinear(-(p.rangeDb ?? 80)),
  attack: coefficient(p.attackSec),
  release: coefficient(p.releaseSec),
  hold: p.holdSec * sampleRate,
});

const remainingHold = (above, held, hold) => {
  if (above) return hold;
  return held > 0 ? held - 1 : held;
};

registerProcessor("diapason-gate", class extends Processor {
  constructor(options) {
    super(options);
    this.env = 0;
    this.hold = 0;
  }

  process(inputs, outputs) {
    const ins = inputs[0], outs = outputs[0];
    if (!ins.length) return true;
    const key = inputs[1] && inputs[1].length ? inputs[1] : ins;
    const s = settings(this.p), n = ins[0].length;
    let env = this.env, held = this.hold, gain = s.floor;
    for (let i = 0; i < n; i++) {
      const above = peakAt(key, i) > s.threshold;
      held = remainingHold(above, held, s.hold);
      env = flushLevel(follow(env, above || held > 0 ? 1 : 0, s.attack, s.release));
      gain = s.floor + (1 - s.floor) * env;
      scaleFrame(ins, outs, i, gain);
    }
    this.env = env;
    this.hold = held;
    this.report(gain);
    return true;
  }
});
