const CUTOFF_HZ = 160;

registerProcessor("diapason-sub", class extends AudioWorkletProcessor {
  constructor() {
    super();
    this.first = 0;
    this.second = 0;
    this.sign = 1;
  }

  process(inputs, outputs) {
    const ins = inputs[0], out = outputs[0][0];
    if (!ins.length) return true;
    const a = 1 - Math.exp((-2 * Math.PI * CUTOFF_HZ) / sampleRate);
    for (let i = 0; i < out.length; i++) {
      let x = 0;
      for (let ch = 0; ch < ins.length; ch++) x += ins[ch][i] / ins.length;
      this.first += a * (x - this.first);
      const low = this.second + a * (this.first - this.second);
      if (this.second <= 0 && low > 0) this.sign = -this.sign;
      this.second = Math.abs(low) < 1e-12 ? 0 : low;
      out[i] = this.second * this.sign;
    }
    return true;
  }
});
