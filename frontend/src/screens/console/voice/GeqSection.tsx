import { GEQ_FREQS } from "../../../audio/strip/state";
import { Section } from "../controls/Section";
import { db, geqBand } from "../format";
import { useSelectedStrip } from "../useSelectedStrip";

function GeqFader({ freq, gainDb, disabled, onChange }: { freq: number; gainDb: number; disabled: boolean; onChange: (gainDb: number) => void }) {
  const name = geqBand(freq);
  return (
    <label className="geq-band" title={`${name} Hz : ${db(gainDb)}`}>
      <input
        type="range"
        className="geq-fader"
        min={-12}
        max={12}
        step={0.5}
        value={gainDb}
        disabled={disabled}
        aria-label={`GEQ ${name} Hz`}
        aria-valuetext={db(gainDb)}
        onChange={(e) => onChange(Number(e.target.value))}
        onDoubleClick={() => onChange(0)}
      />
      <span className="geq-freq">{name}</span>
    </label>
  );
}

export function GeqSection() {
  const { state, toggle, patch, setGeqBand } = useSelectedStrip();
  const { geq } = state;
  return (
    <Section title="GEQ 31 bandes" help="geq" wide on={geq.on} onToggle={() => toggle("geq")}>
      <div className="geq">
        {GEQ_FREQS.map((freq, i) => (
          <GeqFader key={freq} freq={freq} gainDb={geq.gainsDb[i]} disabled={!geq.on} onChange={(gainDb) => setGeqBand(i, gainDb)} />
        ))}
      </div>
      <div className="geq-foot">
        <button type="button" className="cs-in" disabled={!geq.on} onClick={() => patch("geq", { gainsDb: GEQ_FREQS.map(() => 0) })}>
          Flat
        </button>
      </div>
    </Section>
  );
}
