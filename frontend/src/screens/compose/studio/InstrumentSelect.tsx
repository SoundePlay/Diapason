import type { Instrument, StudioFont } from "../../../api/studio";

const DRUM_BANK = 128;

interface InstrumentSelectProps {
  label: string;
  fonts: StudioFont[];
  drums: boolean;
  value: Instrument;
  onPick: (value: Instrument) => void;
}

const idOf = ({ soundfont, bank, program }: Instrument) => JSON.stringify({ soundfont, bank, program });

export function InstrumentSelect({ label, fonts, drums, value, onPick }: InstrumentSelectProps) {
  return (
    <label className="studio-field">
      <span>{label}</span>
      <select value={idOf(value)} onChange={(e) => onPick(JSON.parse(e.target.value) as Instrument)}>
        {fonts.map((font) => (
          <optgroup key={font.name} label={font.name}>
            {font.presets
              .filter((p) => (p.bank === DRUM_BANK) === drums)
              .map((p) => {
                const id = idOf({ soundfont: font.name, bank: p.bank, program: p.program });
                return (
                  <option key={id} value={id}>
                    {p.name}
                  </option>
                );
              })}
          </optgroup>
        ))}
      </select>
    </label>
  );
}
