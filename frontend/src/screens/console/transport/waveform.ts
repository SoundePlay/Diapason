export const BINS = 300;
const cache = new WeakMap<AudioBuffer, number[]>();

function measurePeaks(data: Float32Array) {
  const size = Math.floor(data.length / BINS);
  const stride = Math.max(1, Math.floor(size / 200));
  return Array.from({ length: BINS }, (_, b) => {
    let max = 0;
    for (let i = b * size; i < (b + 1) * size; i += stride) max = Math.max(max, Math.abs(data[i]));
    return max;
  });
}

function peaks(buffer: AudioBuffer) {
  const found = cache.get(buffer) ?? measurePeaks(buffer.getChannelData(0));
  cache.set(buffer, found);
  return found;
}

function barPath(value: number, i: number, top: number) {
  const half = Math.max(0.6, (value / top) * 15);
  return `M${i + 0.5} ${16 - half}V${16 + half}`;
}

export function wavePath(buffers: AudioBuffer[]) {
  if (!buffers.length) return `M0 16H${BINS}`;
  const all = buffers.map(peaks);
  const mixed = all[0].map((_, b) => all.reduce((max, p) => Math.max(max, p[b]), 0));
  return pathOf(mixed);
}

function pathOf(values: number[]) {
  const top = Math.max(...values) || 1;
  return values.map((v, b) => barPath(v, b, top)).join("");
}

export const samplesPath = (data: Float32Array) => pathOf(measurePeaks(data));
