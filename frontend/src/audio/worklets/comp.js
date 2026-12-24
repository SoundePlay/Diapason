import { DB, Processor, dbToLinear, flushGain, peakAt, scaleFrame, smooth, towards } from "./shared.js";

function softKnee(x, threshold, slope, width) {
  const d = x - threshold;
  if (2 * d < -width) return 0;
  if (width > 0 && 2 * Math.abs(d) <= width) return (slope * (d + width / 2) * (d + width / 2)) / (2 * width);
  return slope * d;
}

const coefficient = (sec) => Math.exp(-1 / (sampleRate * Math.max(sec, 0.0001)));

const settings = (p) => ({
  attack: coefficient(p.attackSec),
  release: coefficient(p.releaseSec),
  rms: coefficient(0.015),
  slowAttack: smooth(0.4),
  slowRelease: smooth(1.5),
  slope: p.feedback ? -(p.ratio - 1) : 1 / p.ratio - 1,
  makeup: dbToLinear(p.makeupDb),
  linearRelease: p.linearReleaseDbPerSec / sampleRate,
  quiet: dbToLinear(p.thresholdDb - p.kneeDb / 2),
});

function ballistics(gainDb, target, s) {
  if (target < gainDb) return target + (gainDb - target) * s.attack;
  if (s.linearRelease > 0) return Math.min(target, gainDb + s.linearRelease);
  return target + (gainDb - target) * s.release;
}

registerProcessor("diapason-comp", class extends Processor {
  constructor(options) {
    super(options);
    this.ms = 0;
    this.g = 0;
    this.gSlow = 0;
  }

  process(inputs, outputs) {
    const ins = inputs[0], outs = outputs[0];
    if (!ins.length) return true;
    const p = this.p, s = settings(p), n = ins[0].length;
    const key = p.keyed ? inputs[1] || [] : ins;
    let g = this.g, gSlow = this.gSlow, ms = this.ms, gr = 0, last = NaN, scale = 1;
    for (let i = 0; i < n; i++) {
      let level = peakAt(key, i);
      if (p.rms) {
        ms = level * level + (ms - level * level) * s.rms;
        if (ms < 1e-12) ms = 0;
        level = Math.sqrt(ms);
      }
      const target = level > s.quiet ? softKnee(20 * Math.log10(level + 1e-9) + (p.feedback ? g : 0), p.thresholdDb, s.slope, p.kneeDb) : 0;
      g = flushGain(ballistics(g, target, s));
      gr = g;
      if (p.dual) {
        gSlow = flushGain(towards(gSlow, target, s.slowAttack, s.slowRelease));
        gr = Math.min(g, gSlow);
      }
      if (gr !== last) {
        last = gr;
        scale = p.mix * Math.exp(gr * DB) * s.makeup + 1 - p.mix;
      }
      scaleFrame(ins, outs, i, scale);
    }
    this.g = g;
    this.gSlow = gSlow;
    this.ms = ms;
    this.report(gr);
    return true;
  }
});
