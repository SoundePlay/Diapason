export interface SliderSpec<TKey extends string> {
  key: TKey;
  min: number;
  max: number;
  step: number;
  text: (value: number) => string;
}

export function ParamSliders<TKey extends string>({ specs, values, onChange }: { specs: SliderSpec<TKey>[]; values: Record<TKey, number>; onChange: (key: TKey, value: number) => void }) {
  return (
    <div className="compressor-controls" style={{ marginTop: 22 }}>
      {specs.map(({ key, min, max, step, text }) => (
        <label key={key}>
          {text(values[key])}
          <input type="range" className="bare" min={min} max={max} step={step} value={values[key]} onChange={(e) => onChange(key, Number(e.target.value))} />
        </label>
      ))}
    </div>
  );
}
