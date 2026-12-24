import { Knob } from "../../../components/knob/Knob";
import { LevelMeter } from "../controls/LevelMeter";
import { Section } from "../controls/Section";
import { db } from "../format";
import { useSelectedStrip } from "../useSelectedStrip";

export function GainSection() {
  const { state, set, read } = useSelectedStrip();
  return (
    <Section title="Gain" help="gain">
      <Knob label="Trim" value={state.trimDb} min={-24} max={24} step={0.5} bipolar defaultValue={0} format={db} onChange={(v) => set("trimDb", v)} />
      <button
        type="button"
        className={`cs-in cs-phase${state.polarity ? " active" : ""}`}
        aria-pressed={state.polarity}
        aria-label="Inverser la polarité"
        title="Inverser la polarité (phase)"
        onClick={() => set("polarity", !state.polarity)}
      >
        Ø
      </button>
      <LevelMeter label="In" read={read((s) => s.inputPeakDb)} />
    </Section>
  );
}
