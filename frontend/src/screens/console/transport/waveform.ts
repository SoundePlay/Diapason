export const BINS = 300;
const cache = new WeakMap<AudioBuffer, number[]>();

function measurePeaks(buffer: AudioBuffer) {
  const data = buffer.getChannelData(0);
  const size = Math.floor(data.length / BINS);
  const stride = Math.max(1, Math.floor(size / 200));
  return Array.from({ length: BINS }, (_, b) => {
    let max = 0;
    for (let i = b * size; i < (b + 1) * size; i += stride) max = Math.max(max, Math.abs(data[i]));
    return max;
  });
}

function peaks(buffer: AudioBuffer) {
  const found = cache.get(buffer) ?? measurePeaks(buffer);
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
  const top = Math.max(...mixed) || 1;
  return mixed.map((v, b) => barPath(v, b, top)).join("");
}
