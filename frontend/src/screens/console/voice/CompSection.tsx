import { compModel } from "../../../audio/strip/compressor";
import { COMP_MODELS, DEFAULT_STRIP, type CompModel } from "../../../audio/strip/state";
import { Choices } from "../controls/Choices";
import { GrMeter } from "../controls/GrMeter";
import { KeySelect } from "../controls/KeySelect";
import { Section } from "../controls/Section";
import { SpecKnobs } from "../controls/SpecKnobs";
import { DynGraph } from "../graphs/DynGraph";
import { GrHistory } from "../graphs/GrHistory";
import { COMP_OUTPUT, COMP_RATIO, compThreshold } from "../knobSpecs";
import { useSelectedStrip } from "../useSelectedStrip";
import { BusSteps, OptoMode, StandardTiming, type CompControlsProps } from "./CompControls";
import { hasRatioKnob, MODEL_SNAP } from "./compModels";

const MODEL_CHOICES = (Object.keys(COMP_MODELS) as CompModel[]).map((model) => [COMP_MODELS[model].label, model] as const);

function CompGraphs({ comp, onChange }: CompControlsProps) {
  const { readDyn, liveStrip } = useSelectedStrip();

  function historyPoint() {
    const strip = liveStrip();
    if (!strip || !comp.on) return null;
    return { inDb: strip.compInDb, grDb: strip.compGrDb, outDb: strip.compInDb + strip.compGrDb + comp.makeupDb };
  }

  return (
    <div className="comp-graphs">
      <DynGraph
        thresholdDb={comp.thresholdDb}
        ratio={comp.ratio}
        makeupDb={comp.makeupDb}
        kneeDb={compModel(comp).kneeDb}
        thresholdRange={[-46, 0]}
        onThreshold={(thresholdDb) => onChange({ thresholdDb })}
        onRatio={hasRatioKnob(comp.model) ? (ratio) => onChange({ ratio }) : undefined}
        read={readDyn((s) => s.compInDb, (s) => s.compGrDb)}
      />
      <GrHistory thresholdDb={comp.thresholdDb} read={historyPoint} />
    </div>
  );
}

function CompKnobs({ comp, onChange }: CompControlsProps) {
  const { read } = useSelectedStrip();
  const main = [compThreshold(comp.model === "opto" ? "Peak red." : "Thresh")];
  const knobs = { values: comp, defaults: DEFAULT_STRIP.comp, disabled: !comp.on };
  return (
    <div className="dyn-knobs dyn-knobs--wide">
      <SpecKnobs {...knobs} specs={main} onChange={(key, value) => onChange({ [key]: value })} />
      {hasRatioKnob(comp.model) && <SpecKnobs {...knobs} specs={[COMP_RATIO]} onChange={(key, value) => onChange({ [key]: value })} />}
      {comp.model === "opto" && <OptoMode comp={comp} onChange={onChange} />}
      {comp.model === "bus" && <BusSteps comp={comp} onChange={onChange} />}
      {comp.model === "standard" && <StandardTiming comp={comp} onChange={onChange} />}
      <SpecKnobs {...knobs} specs={COMP_OUTPUT} onChange={(key, value) => onChange({ [key]: value })} />
      <KeySelect value={comp.key} none="Sa propre voie" onChange={(key) => onChange({ key })} />
      <GrMeter read={read((s) => s.compGrDb, 0)} />
    </div>
  );
}

export function CompSection() {
  const { state, patch, toggle } = useSelectedStrip();
  const { comp } = state;
  const controls: CompControlsProps = { comp, onChange: (values) => patch("comp", values) };
  return (
    <Section title="Compresseur" help="comp" grow on={comp.on} onToggle={() => toggle("comp")}>
      <div className="comp-models" role="group" aria-label="Modèle de compresseur">
        <Choices options={MODEL_CHOICES} value={comp.model} onPick={(model) => patch("comp", { model, ...MODEL_SNAP[model](comp) })} />
      </div>
      <CompGraphs {...controls} />
      <CompKnobs {...controls} />
    </Section>
  );
}
