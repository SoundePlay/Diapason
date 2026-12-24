const CAPS = [62, 38, 80, 50, 70];

function Fader({ x, y, accent }: { x: number; y: number; accent: boolean }) {
  return (
    <g>
      <line x1={x} y1="14" x2={x} y2="126" stroke="var(--border)" strokeWidth="4" strokeLinecap="round" />
      <rect x={x - 12} y={y - 7} width="24" height="14" rx="3" fill={accent ? "var(--accent-strong)" : "var(--nav-bg)"} />
      <line x1={x - 7} y1={y} x2={x + 7} y2={y} stroke="#fff" strokeWidth="1.5" opacity="0.7" />
    </g>
  );
}

export function FaderArt() {
  return (
    <svg className="fader-art" viewBox="0 0 170 140" width="170" height="140" aria-hidden="true">
      {CAPS.map((y, i) => (
        <Fader key={i} x={17 + i * 34} y={y} accent={i === 1} />
      ))}
    </svg>
  );
}
