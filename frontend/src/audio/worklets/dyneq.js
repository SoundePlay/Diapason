import { Processor, dbToLinear, flushGain, peakAt, towards } from "./shared.js";

const reduction = (peak, p) => -Math.min(p.rangeDb, Math.max(0, (20 * Math.log10(peak + 1e-9) - p.thresholdDb) * 0.75));

registerProcessor("diapason-dyneq", class extends Processor {
  constructor(options) {
    super(options);
    this.g = 0;
  }

  process(inputs, outputs) {
    const ins = inputs[0], out = outputs[0][0];
    if (!ins.length) return true;
    const p = this.p;
    const attack = Math.exp(-1 / (sampleRate * 0.005)), release = Math.exp(-1 / (sampleRate * 0.08));
    const quiet = dbToLinear(p.thresholdDb);
    let g = this.g;
    for (let i = 0; i < out.length; i++) {
      const peak = peakAt(ins, i);
      g = flushGain(towards(g, peak > quiet ? reduction(peak, p) : 0, attack, release));
      out[i] = g;
    }
    this.g = g;
    this.report(g);
    return true;
  }
});
