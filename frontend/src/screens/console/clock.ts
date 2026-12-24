export function clock(sec: number) {
  const whole = Math.floor(sec + 0.001);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

export function parseClock(text: string): number | null {
  const found = /^\s*(?:(\d+)\s*:\s*)?(\d+(?:[.,]\d+)?)\s*$/.exec(text);
  return found ? Number(found[1] ?? 0) * 60 + Number(found[2].replace(",", ".")) : null;
}
