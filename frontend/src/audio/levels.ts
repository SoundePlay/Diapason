export const dbToGain = (db: number) => Math.pow(10, db / 20);

export function createAnalyser(ctx: BaseAudioContext, fftSize = 2048) {
  const analyser = ctx.createAnalyser();
  analyser.fftSize = fftSize;
  return analyser;
}

export function peakOf(samples: Float32Array) {
  let peak = 0;
  for (const v of samples) peak = Math.max(peak, Math.abs(v));
  return peak;
}

export function peakDb(analyser: AnalyserNode, scratch: Float32Array<ArrayBuffer>) {
  analyser.getFloatTimeDomainData(scratch);
  return 20 * Math.log10(peakOf(scratch) || 1e-6);
}

export function normalizePeak(buffer: AudioBuffer, targetDb: number) {
  const data = buffer.getChannelData(0);
  const gain = dbToGain(targetDb) / (peakOf(data) || 1);
  for (let i = 0; i < data.length; i++) data[i] *= gain;
  return buffer;
}
