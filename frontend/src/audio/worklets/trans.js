import { DB, Processor, follow, peakAt, scaleFrame, smooth } from "./shared.js";

const FULL = Math.pow(10, 9 / 20);
const part = (a, b) => (a <= b ? 0 : a >= b * FULL ? 1 : (20 * Math.log10(a / b)) / 9);
const amountDb = (amount, a, b) => (amount ? amount * 12 * part(a + 1e-6, b + 1e-6) : 0);
const flushSmall = (gainDb) => (Math.abs(gainDb) < 1e-4 ? 0 : gainDb);

const settings = () => ({
  peakAttack: smooth(0.001),
  slowAttack: smooth(0.02),
  peakRelease: smooth(0.08),
  shortRelease: smooth(0.05),
  longRelease: smooth(0.4),
  ramp: smooth(0.002),
});

registerProcessor("diapason-trans", class extends Processor {
  constructor(options) {
    super(options);
    this.fast = 0;
    this.slow = 0;
    this.short = 0;
    this.long = 0;
    this.ga = 0;
    this.gs = 0;
  }

  process(inputs, outputs) {
    const ins = inputs[0], outs = outputs[0];
    if (!ins.length) return true;
    const p = this.p, s = settings();
    let { fast, slow, short, long, ga, gs } = this, last = NaN, gain = 1;
    for (let i = 0; i < ins[0].length; i++) {
      const peak = peakAt(ins, i);
      fast = follow(fast, peak, s.peakAttack, s.peakRelease);
      slow = follow(slow, fast, s.slowAttack, 0);
      short = follow(short, peak, 0, s.shortRelease);
      long = follow(long, short, 0, s.longRelease);
      const boost = amountDb(p.attack, fast, slow);
      const tail = amountDb(p.sustain, long, short);
      ga = flushSmall(boost + (ga - boost) * s.ramp);
      gs = flushSmall(Math.abs(tail) < Math.abs(gs) ? tail : tail + (gs - tail) * s.ramp);
      if (ga + gs !== last) {
        last = ga + gs;
        gain = Math.exp(last * DB);
      }
      scaleFrame(ins, outs, i, gain);
    }
    if (fast < 1e-9) fast = slow = 0;
    if (long < 1e-9) short = long = 0;
    Object.assign(this, { fast, slow, short, long, ga, gs });
    return true;
  }
});
