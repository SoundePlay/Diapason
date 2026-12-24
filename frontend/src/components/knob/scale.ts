export interface KnobScale {
  min: number;
  max: number;
  log?: boolean;
  step?: number;
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export const toPosition = (v: number, { min, max, log }: KnobScale) => (log ? Math.log(v / min) / Math.log(max / min) : (v - min) / (max - min));

export function fromPosition(position: number, { min, max, log, step }: KnobScale) {
  const p = clamp(position, 0, 1);
  const v = log ? min * Math.pow(max / min, p) : min + p * (max - min);
  return step ? clamp(Math.round(v / step) * step, min, max) : v;
}

export function nudge(value: number, delta: number, scale: KnobScale) {
  const next = fromPosition(toPosition(value, scale) + delta / 100, scale);
  const stuck = next === value && scale.step;
  return stuck ? clamp(value + Math.sign(delta) * scale.step!, scale.min, scale.max) : next;
}
