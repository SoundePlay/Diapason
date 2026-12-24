import type { EqBandState } from "../../../audio/strip/state";
import { clamp } from "../format";
import { curvePath, DB_LINES, FREQ_LINES, fracX, fracY } from "./eqScale";

function Zone({ band, half }: { band: EqBandState; half: number }) {
  const left = clamp(fracX(band.freqHz / half), 0, 1);
  const right = clamp(fracX(band.freqHz * half), 0, 1);
  return <rect x={left * 400} width={(right - left) * 400} y="0" height="120" className="eq-zone" />;
}

function Grid() {
  return (
    <>
      {FREQ_LINES.map(([f]) => (
        <line key={f} x1={fracX(f) * 400} x2={fracX(f) * 400} y1="0" y2="120" className="eq-grid" />
      ))}
      {DB_LINES.map((d) => (
        <line key={d} x1="0" x2="400" y1={fracY(d) * 120} y2={fracY(d) * 120} className={`eq-grid${d ? "" : " eq-grid--zero"}`} />
      ))}
    </>
  );
}

export function EqPlot({ band, half, before, curve }: { band: EqBandState | null; half: number | null; before: Float32Array; curve: Float32Array }) {
  return (
    <svg viewBox="0 0 400 120" preserveAspectRatio="none" role="img" aria-label="Courbe de réponse HPF + EQ">
      {band && half && <Zone band={band} half={half} />}
      <Grid />
      {band && <line x1={fracX(band.freqHz) * 400} x2={fracX(band.freqHz) * 400} y1={fracY(band.gainDb) * 120} y2="120" className="eq-guide" />}
      <path d={curvePath(before)} className="eq-before" />
      <path d={curvePath(curve)} className="eq-path" />
    </svg>
  );
}
