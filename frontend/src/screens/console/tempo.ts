export function tapTempoMs(taps: number[]): number | null {
  const recent = taps.filter((t, i) => i === taps.length - 1 || taps[i + 1] - t < 2000).slice(-5);
  if (recent.length < 2) return null;
  return Math.round(Math.min(2000, Math.max(20, (recent[recent.length - 1] - recent[0]) / (recent.length - 1))));
}
