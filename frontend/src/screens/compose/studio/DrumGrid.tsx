import { loopSteps, PARTS, STEPS_PER_BAR, type DrumPattern, type DrumRow } from "../../../audio/drumGrid";
import { STEPS_PER_BEAT } from "../../../audio/hum/rhythm";
import { Slider } from "../../console/finalize/Slider";

const MAX_TUNE = 12;
const MAX_VOLUME = 1.5;

interface DrumGridProps {
  pattern: DrumPattern;
  selected: number;
  onSelect: (row: number) => void;
  onChange: (row: number, change: Partial<DrumRow>) => void;
}

export function DrumGrid({ pattern, selected, onSelect, onChange }: DrumGridProps) {
  const row = pattern.rows[selected];
  const bars = Array.from({ length: loopSteps(pattern) / STEPS_PER_BAR }, (_, bar) => bar * STEPS_PER_BAR);
  const toggle = (i: number, step: number) => onChange(i, { steps: pattern.rows[i].steps.map((on, s) => (s === step ? !on : on)) });
  return (
    <>
      {bars.map((start) => (
        <div key={start} className="step-grid">
          {bars.length > 1 && <span className="step-title">Mesure {start / STEPS_PER_BAR + 1}</span>}
          {pattern.rows.map((r, i) => (
            <div key={PARTS[i].name} className={`step-row${r.muted ? " muted" : ""}`}>
              <button type="button" className={`cs-in${i === selected ? " active" : ""}`} aria-pressed={i === selected} onClick={() => onSelect(i)}>
                {PARTS[i].name}
              </button>
              {r.steps.slice(start, start + STEPS_PER_BAR).map((on, k) => (
                <button
                  key={k}
                  type="button"
                  className={`step-cell${Math.floor(k / STEPS_PER_BEAT) % 2 ? " offbeat" : ""}`}
                  aria-pressed={on}
                  aria-label={`${PARTS[i].name}, mesure ${start / STEPS_PER_BAR + 1}, case ${k + 1}`}
                  onClick={() => toggle(i, start + k)}
                />
              ))}
            </div>
          ))}
        </div>
      ))}
      <h4 className="step-title">{PARTS[selected].name}</h4>
      <div className="share-actions">
        {PARTS[selected].sounds.length > 1 &&
          PARTS[selected].sounds.map(([key, name]) => (
            <button key={key} type="button" className={`cs-in${row.key === key ? " active" : ""}`} aria-pressed={row.key === key} onClick={() => onChange(selected, { key })}>
              {name}
            </button>
          ))}
        <button type="button" className={`cs-in${row.muted ? " active" : ""}`} aria-pressed={row.muted} onClick={() => onChange(selected, { muted: !row.muted })}>
          Muet
        </button>
      </div>
      <Slider label="Hauteur" value={row.tune} min={-MAX_TUNE} max={MAX_TUNE} step={1} format={(v) => `${v > 0 ? "+" : ""}${v} ½ ton`} onChange={(tune) => onChange(selected, { tune })} />
      <Slider label="Volume" value={row.volume} max={MAX_VOLUME} step={0.05} format={(v) => `${Math.round(v * 100)} %`} onChange={(volume) => onChange(selected, { volume })} />
    </>
  );
}
