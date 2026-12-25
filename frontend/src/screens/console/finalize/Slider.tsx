interface SliderProps {
  label: string;
  value: number;
  min?: number;
  max: number;
  step?: number;
  format: (v: number) => string;
  onChange: (v: number) => void;
}

export function Slider({ label, value, min = 0, max, step = 0.1, format, onChange }: SliderProps) {
  return (
    <label className="finish-slider">
      <span>{label}</span>
      <input type="range" className="bare" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <output>{format(value)}</output>
    </label>
  );
}
