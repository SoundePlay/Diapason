interface StepSelectProps {
  label: string;
  value: number;
  steps: number[];
  format: (v: number) => string;
  disabled?: boolean;
  onChange: (v: number) => void;
}

export function StepSelect({ label, value, steps, format, disabled, onChange }: StepSelectProps) {
  return (
    <label className="knob-sel">
      <span className="knob-label">{label}</span>
      <select className="mx-route" value={value} disabled={disabled} onChange={(e) => onChange(Number(e.target.value))}>
        {steps.map((v) => (
          <option key={v} value={v}>
            {format(v)}
          </option>
        ))}
      </select>
    </label>
  );
}
