export function createDistortion(ctx: BaseAudioContext, amount: number): WaveShaperNode {
  const shaper = ctx.createWaveShaper();
  const n = 2048;
  shaper.curve = Float32Array.from({ length: n }, (_, i) => {
    const x = (i / (n - 1)) * 2 - 1;
    return ((1 + amount) * x) / (1 + amount * Math.abs(x));
  });
  shaper.oversample = "4x";
  return shaper;
}

function reverbImpulse(ctx: BaseAudioContext, decaySec: number, wet: number) {
  const length = Math.floor(ctx.sampleRate * decaySec);
  const impulse = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = impulse.getChannelData(0);
  for (let i = 1; i < length; i++) data[i] = (Math.random() * 2 - 1) * wet * 0.1 * Math.exp((-6.9 * i) / length);
  data[0] = 1;
  return impulse;
}

export function createReverb(ctx: BaseAudioContext, decaySec: number, wet: number): ConvolverNode {
  const convolver = ctx.createConvolver();
  convolver.normalize = false;
  convolver.buffer = reverbImpulse(ctx, decaySec, wet);
  return convolver;
}
