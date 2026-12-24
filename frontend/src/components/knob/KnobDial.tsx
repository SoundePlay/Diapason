const SWEEP = 270;
const R = 17;
const START = -SWEEP / 2;

function polar(deg: number): [number, number] {
  const a = ((deg - 90) * Math.PI) / 180;
  return [24 + R * Math.cos(a), 24 + R * Math.sin(a)];
}

function arc(from: number, to: number) {
  if (to < from) [from, to] = [to, from];
  const [x1, y1] = polar(from);
  const [x2, y2] = polar(to);
  return `M${x1} ${y1} A${R} ${R} 0 ${to - from > 180 ? 1 : 0} 1 ${x2} ${y2}`;
}

export function KnobDial({ position, bipolar }: { position: number; bipolar?: boolean }) {
  const angle = START + position * SWEEP;
  const [tipX, tipY] = polar(angle);
  return (
    <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true">
      <path d={arc(START, START + SWEEP)} className="knob-track" />
      {position > 0.001 && !bipolar && <path d={arc(START, angle)} className="knob-value" />}
      {bipolar && Math.abs(angle) > 0.5 && <path d={arc(0, angle)} className="knob-value" />}
      <circle cx="24" cy="24" r="11" className="knob-cap" />
      <line x1="24" y1="24" x2={tipX * 0.55 + 24 * 0.45} y2={tipY * 0.55 + 24 * 0.45} className="knob-pointer" />
    </svg>
  );
}
