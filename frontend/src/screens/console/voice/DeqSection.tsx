import { DEFAULT_STRIP, type DynBandState } from "../../../audio/strip/state";
import { GrMeter } from "../controls/GrMeter";
import { Section } from "../controls/Section";
import { SpecKnobs } from "../controls/SpecKnobs";
import { DEQ_KNOBS } from "../knobSpecs";
import { useSelectedStrip } from "../useSelectedStrip";

function DeqBandColumn({ index, band, enabled }: { index: number; band: DynBandState; enabled: boolean }) {
  const { setDeqBand, read } = useSelectedStrip();
  return (
    <div className="eq-col deq-col">
      <span className="eq-col-name">
        Bande {index + 1}{" "}
        <button
          type="button"
          className={`cs-in${band.on ? " active" : ""}`}
          aria-pressed={band.on}
          aria-label={`Bande dynamique ${index + 1}`}
          disabled={!enabled}
          onClick={() => setDeqBand(index, { on: !band.on })}
        >
          On
        </button>
      </span>
      <SpecKnobs
        specs={DEQ_KNOBS}
        values={band}
        defaults={DEFAULT_STRIP.deq.bands[index]}
        disabled={!enabled || !band.on}
        onChange={(key, value) => setDeqBand(index, { [key]: value })}
      />
      <GrMeter read={read((s) => s.deqGrDb(index), 0)} />
    </div>
  );
}

export function DeqSection() {
  const { state, toggle } = useSelectedStrip();
  const { deq } = state;
  return (
    <Section title="EQ dynamique" help="deq" on={deq.on} onToggle={() => toggle("deq")}>
      {deq.bands.map((band, i) => (
        <DeqBandColumn key={i} index={i} band={band} enabled={deq.on} />
      ))}
    </Section>
  );
}
