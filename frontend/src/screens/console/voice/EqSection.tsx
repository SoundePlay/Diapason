import { DEFAULT_STRIP, type EqBandState } from "../../../audio/strip/state";
import { useConsole } from "../context";
import { Section } from "../controls/Section";
import { SpecKnobs } from "../controls/SpecKnobs";
import { EqGraph } from "../graphs/EqGraph";
import { EQ_FREQ, EQ_GAIN, EQ_Q } from "../knobSpecs";
import { useSelectedStrip } from "../useSelectedStrip";

const BAND_NAMES = ["LF · grave", "LM · bas médium", "HM · haut médium", "HF · aigu"];

interface FocusProps {
  focus: number | null;
  onFocus: (band: number) => void;
}

function EqBandColumn({ index, band, focused, disabled, onFocus }: { index: number; band: EqBandState; focused: boolean; disabled: boolean; onFocus: () => void }) {
  const { setEqBand } = useSelectedStrip();
  const specs = band.type === "peaking" ? [EQ_GAIN, EQ_FREQ, EQ_Q] : [EQ_GAIN, EQ_FREQ];
  return (
    <div className={`eq-col${focused ? " eq-col--focus" : ""}`} onPointerDown={onFocus} onFocus={onFocus}>
      <span className="eq-col-name">{index + 1} · {BAND_NAMES[index]}</span>
      <SpecKnobs<"gainDb" | "freqHz" | "q">
        specs={specs}
        values={band}
        defaults={{ gainDb: 0, freqHz: DEFAULT_STRIP.eq.bands[index].freqHz, q: 1 }}
        disabled={disabled}
        onChange={(key, value) => setEqBand(index, { [key]: value })}
      />
    </div>
  );
}

export function EqSection({ focus, onFocus }: FocusProps) {
  const { sel, playback } = useConsole();
  const { state, toggle, patch, setEqBand } = useSelectedStrip();
  const { eq } = state;
  return (
    <Section title="EQ" help="eq" grow on={eq.on} onToggle={() => toggle("eq")}>
      <EqGraph
        key={String(sel)}
        focus={focus}
        onFocus={onFocus}
        state={state}
        onBand={setEqBand}
        onHpf={(freqHz) => patch("hpf", { freqHz })}
        rta={playback.strip(sel)?.rta ?? null}
      />
      <div className="eq-grid-knobs">
        {eq.bands.map((band, i) => (
          <EqBandColumn key={i} index={i} band={band} focused={focus === i} disabled={!eq.on} onFocus={() => onFocus(i)} />
        ))}
      </div>
    </Section>
  );
}
