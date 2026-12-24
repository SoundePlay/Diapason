import { DB, Processor, dbToLinear, flushGain, flushLevel, follow, peakAt, scaleFrame, smooth, towards } from "./shared.js";

registerProcessor("diapason-duck", class extends Processor {
  constructor(options) {
    super(options);
    this.env = 0;
    this.g = 0;
  }

  process(inputs, outputs) {
    const ins = inputs[0], outs = outputs[0], key = inputs[1] || [];
    if (!ins.length) return true;
    const p = this.p, threshold = dbToLinear(p.thresholdDb);
    const attack = smooth(p.attackSec), release = smooth(p.releaseSec), detectUp = smooth(0.005), detectDown = smooth(0.05);
    let env = this.env, g = this.g, last = NaN, gain = 1;
    for (let i = 0; i < ins[0].length; i++) {
      env = flushLevel(follow(env, peakAt(key, i), detectUp, detectDown));
      g = flushGain(towards(g, p.keyed && env > threshold ? -p.depthDb : 0, attack, release));
      if (g !== last) {
        last = g;
        gain = Math.exp(g * DB);
      }
      scaleFrame(ins, outs, i, gain);
    }
    this.env = env;
    this.g = g;
    this.report(g);
    return true;
  }
});
