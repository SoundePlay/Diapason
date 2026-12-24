export const FREQ_MIN_HZ = 20;
export const FREQ_MAX_HZ = 20000;

const LOG_MIN = Math.log2(FREQ_MIN_HZ);
const OCTAVES = Math.log2(FREQ_MAX_HZ) - LOG_MIN;

export const sliderPositionToFreq = (position01: number) => Math.pow(2, LOG_MIN + position01 * OCTAVES);

export function freqToSliderPosition(freqHz: number) {
  const clamped = Math.min(Math.max(freqHz, FREQ_MIN_HZ), FREQ_MAX_HZ);
  return (Math.log2(clamped) - LOG_MIN) / OCTAVES;
}

export function formatFreq(freqHz: number) {
  if (freqHz >= 1000) return `${(freqHz / 1000).toFixed(freqHz >= 10000 ? 1 : 2)} kHz`;
  return `${Math.round(freqHz)} Hz`;
}
