import type { EqBandState } from "../../../audio/strip/state";
import { clamp, db, shortHz } from "../format";
import { DB_LINES, FREQ_LINES, fracX, fracY } from "./eqScale";

export function EqTicks() {
  return (
    <>
      {FREQ_LINES.map(([f, t]) => (
        <span key={f} className={`eq-tick${f === 20000 ? " eq-tick--last" : ""}`} style={{ left: `${fracX(f) * 100}%` }}>{t}</span>
      ))}
      {DB_LINES.map((d) => (
        <span key={d} className="eq-tick eq-tick--db" style={{ top: `${fracY(d) * 100}%` }}>{d > 0 ? `+${d}` : d}</span>
      ))}
    </>
  );
}

export function EqValues({ bands, focus }: { bands: EqBandState[]; focus: number | null }) {
  return bands.map((b, i) =>
    i !== focus && b.gainDb ? (
      <span key={i} className="eq-value" style={{ left: `${clamp(fracX(b.freqHz), 0.07, 0.93) * 100}%`, top: `${fracY(b.gainDb) * 100}%` }}>
        {shortHz(b.freqHz)} · {db(b.gainDb)}
      </span>
    ) : null,
  );
}

export function EqReadout({ band, hasQ }: { band: EqBandState; hasQ: boolean }) {
  return (
    <output
      className={`eq-readout${fracX(band.freqHz) > 0.6 ? " eq-readout--left" : ""}`}
      style={{ left: `${fracX(band.freqHz) * 100}%`, top: `${clamp(fracY(band.gainDb), 0.08, 0.86) * 100}%` }}
    >
      {shortHz(band.freqHz)} · {db(band.gainDb)} · {hasQ ? `Q ${band.q.toFixed(1)}` : "shelf"}
    </output>
  );
}
