import { FADER_MIN_DB } from "../../../audio/strip/state";
import { LevelMeter } from "../controls/LevelMeter";
import { fader } from "../format";

interface MixFaderProps {
  label: string;
  value: number;
  onChange: (v: number) => void;
  meters?: { label: string; read: () => number }[];
}

export function MixFader({ label, value, onChange, meters = [] }: MixFaderProps) {
  return (
    <div className="fader-col">
      <div className="fader-wrap">
        <input
          type="range"
          className="fader"
          aria-label={`Fader ${label}`}
          aria-valuetext={fader(value)}
          min={FADER_MIN_DB}
          max={10}
          step={0.5}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          onDoubleClick={() => onChange(0)}
        />
        {meters.map((m) => (
          <LevelMeter key={m.label} label={m.label} read={m.read} />
        ))}
      </div>
      <span className="knob-value-text">{fader(value)}</span>
    </div>
  );
}
