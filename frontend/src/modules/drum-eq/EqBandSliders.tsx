import { formatFreq } from "../../audio/frequency";
import type { DrumEqMatchParams } from "../../api/types";

export function EqBandSliders({ params, gains, onChange }: { params: DrumEqMatchParams; gains: number[]; onChange: (band: number, gainDb: number) => void }) {
  return (
    <div className="eq-bands" style={{ marginTop: 22 }}>
      {params.userBands.map((freq, i) => (
        <div key={freq} className="eq-band">
          <label>{formatFreq(freq)}</label>
          <input
            type="range"
            className="bare"
            min={params.gainRangeDbMin}
            max={params.gainRangeDbMax}
            step={0.5}
            value={gains[i] ?? 0}
            onChange={(e) => onChange(i, Number(e.target.value))}
          />
          <span>{(gains[i] ?? 0).toFixed(1)} dB</span>
        </div>
      ))}
    </div>
  );
}
