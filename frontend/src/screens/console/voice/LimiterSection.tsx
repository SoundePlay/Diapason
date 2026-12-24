import { DEFAULT_STRIP } from "../../../audio/strip/state";
import { GrMeter } from "../controls/GrMeter";
import { Section } from "../controls/Section";
import { SpecKnobs } from "../controls/SpecKnobs";
import { DynGraph } from "../graphs/DynGraph";
import { LIMITER_KNOBS } from "../knobSpecs";
import { useSelectedStrip } from "../useSelectedStrip";

export function LimiterSection() {
  const { state, toggle, patch, read, readDyn } = useSelectedStrip();
  const { limiter } = state;
  return (
    <Section title="Limiteur" help="limiter" on={limiter.on} onToggle={() => toggle("limiter")}>
      <DynGraph
        thresholdDb={limiter.ceilingDb}
        ratio={Infinity}
        thresholdRange={[-24, 0]}
        onThreshold={(ceilingDb) => patch("limiter", { ceilingDb })}
        read={readDyn((s) => s.limInDb, (s) => s.limiterGrDb)}
      />
      <div className="dyn-knobs">
        <SpecKnobs
          specs={LIMITER_KNOBS}
          values={limiter}
          defaults={DEFAULT_STRIP.limiter}
          disabled={!limiter.on}
          onChange={(key, value) => patch("limiter", { [key]: value })}
        />
        <GrMeter read={read((s) => s.limiterGrDb, 0)} />
      </div>
    </Section>
  );
}
