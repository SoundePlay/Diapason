interface SliderProps {
  label: string;
  value: number;
  max: number;
  format: (v: number) => string;
  onChange: (v: number) => void;
}

export function Slider({ label, value, max, format, onChange }: SliderProps) {
  return (
    <label className="finish-slider">
      <span>{label}</span>
      <input type="range" className="bare" min={0} max={max} step={0.1} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <output>{format(value)}</output>
    </label>
  );
}
