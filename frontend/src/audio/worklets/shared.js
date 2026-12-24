export const DB = Math.LN10 / 20;

export const dbToLinear = (db) => Math.pow(10, db / 20);
export const smooth = (sec) => (sec ? Math.exp(-1 / (sampleRate * Math.max(sec, 0.0001))) : 0);
export const follow = (env, x, att, rel) => x + (env - x) * (x > env ? att : rel);
export const towards = (gainDb, target, down, up) => target + (gainDb - target) * (target < gainDb ? down : up);
export const flushLevel = (level) => (level < 1e-6 ? 0 : level);
export const flushGain = (gainDb) => (gainDb > -1e-4 ? 0 : gainDb);

export function peakAt(channels, i) {
  let peak = 0;
  for (let ch = 0; ch < channels.length; ch++) peak = Math.max(peak, Math.abs(channels[ch][i]));
  return peak;
}

export function scaleFrame(ins, outs, i, gain) {
  for (let ch = 0; ch < ins.length; ch++) outs[ch][i] = ins[ch][i] * gain;
}

export class Processor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.p = options.processorOptions;
    this.blocks = 0;
    this.port.onmessage = (e) => Object.assign(this.p, e.data);
  }

  report(value) {
    if (++this.blocks % 8 === 0) this.port.postMessage(value);
  }
}
