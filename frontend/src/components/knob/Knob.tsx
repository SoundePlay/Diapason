import { KnobDial } from "./KnobDial";
import { toPosition, type KnobScale } from "./scale";
import { useKnobControls } from "./useKnobControls";

interface KnobProps extends KnobScale {
  label: string;
  value: number;
  onChange: (value: number) => void;
  format: (value: number) => string;
  bipolar?: boolean;
  defaultValue?: number;
  disabled?: boolean;
}

export function Knob({ label, format, bipolar, ...controls }: KnobProps) {
  const { value, min, max, disabled } = controls;
  const handlers = useKnobControls(controls);

  return (
    <div className={`knob${disabled ? " knob--off" : ""}`}>
      <div
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={format(value)}
        aria-disabled={disabled}
        className="knob-dial"
        {...handlers}
      >
        <KnobDial position={toPosition(value, controls)} bipolar={bipolar} />
      </div>
      <span className="knob-label">{label}</span>
      <span className="knob-value-text">{format(value)}</span>
    </div>
  );
}
