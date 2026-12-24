import { BUS_ATTACKS, BUS_RATIOS, BUS_RELEASES, DEFAULT_STRIP, type CompState } from "../../../audio/strip/state";
import { Choices } from "../controls/Choices";
import { SpecKnobs } from "../controls/SpecKnobs";
import { StepSelect } from "../controls/StepSelect";
import { ms } from "../format";
import { COMP_TIMING } from "../knobSpecs";

export interface CompControlsProps {
  comp: CompState;
  onChange: (values: Partial<CompState>) => void;
}

export function OptoMode({ comp, onChange }: CompControlsProps) {
  return (
    <div className="knob-sel">
      <span className="knob-label">Mode</span>
      <Choices options={[["Compress", 3], ["Limit", 10]]} value={comp.ratio} disabled={!comp.on} onPick={(ratio) => onChange({ ratio })} />
    </div>
  );
}

export function BusSteps({ comp, onChange }: CompControlsProps) {
  return (
    <>
      <StepSelect label="Ratio" value={comp.ratio} steps={BUS_RATIOS} format={(v) => `${v}:1`} disabled={!comp.on} onChange={(ratio) => onChange({ ratio })} />
      <StepSelect label="Attack" value={comp.attackSec} steps={BUS_ATTACKS} format={ms} disabled={!comp.on} onChange={(attackSec) => onChange({ attackSec })} />
      <StepSelect
        label="Release"
        value={comp.autoRelease ? 0 : comp.releaseSec}
        steps={[0, ...BUS_RELEASES]}
        format={(v) => (v === 0 ? "Auto" : `${v} s`)}
        disabled={!comp.on}
        onChange={(v) => onChange({ autoRelease: v === 0, releaseSec: v || comp.releaseSec })}
      />
    </>
  );
}

export function StandardTiming({ comp, onChange }: CompControlsProps) {
  return (
    <>
      <SpecKnobs
        specs={COMP_TIMING}
        values={comp}
        defaults={DEFAULT_STRIP.comp}
        disabled={!comp.on}
        onChange={(key, value) => onChange({ [key]: value })}
      />
      <div className="knob-sel">
        <span className="knob-label">Détection</span>
        <Choices options={[["Peak", false], ["RMS", true]]} value={comp.rms} disabled={!comp.on} onPick={(rms) => onChange({ rms })} />
      </div>
    </>
  );
}
