import { GrMeter } from "../controls/GrMeter";
import { KeySelect } from "../controls/KeySelect";
import { useSelectedStrip } from "../useSelectedStrip";
import { ModuleSection } from "./ModuleSection";

export function GateSection() {
  const { read } = useSelectedStrip();
  return (
    <ModuleSection module="gate">
      <GrMeter read={read((s) => s.gateGrDb, 0)} />
    </ModuleSection>
  );
}

export function MultiSection() {
  const { state, read } = useSelectedStrip();
  const names = state.multi.four ? ["Grave", "Bas méd.", "Haut méd.", "Aigu"] : ["Grave", "Médium", "Aigu"];
  return (
    <ModuleSection module="multi">
      {names.map((label, band) => (
        <div key={label} className="multi-gr">
          <span className="knob-label">{label}</span>
          <GrMeter read={read((s) => s.multiGrDb(band), 0)} />
        </div>
      ))}
    </ModuleSection>
  );
}

export function DuckSection() {
  const { state, patch, read } = useSelectedStrip();
  return (
    <ModuleSection module="duck">
      <KeySelect value={state.duck.key} none="Choisir une voie" onChange={(key) => patch("duck", { key })} />
      <GrMeter read={read((s) => s.duckGrDb, 0)} />
    </ModuleSection>
  );
}
