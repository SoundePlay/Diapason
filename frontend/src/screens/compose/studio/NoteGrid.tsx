import { STEPS_PER_BAR } from "../../../audio/drumGrid";
import { STEPS_PER_BEAT, type ScoreNote } from "../../../audio/hum/rhythm";
import { noteAt, pitchName, toggleNote } from "../../../audio/noteGrid";

interface NoteGridProps {
  notes: ScoreNote[];
  rows: number[];
  first: number;
  limit: number;
  length: number;
  onChange: (notes: ScoreNote[]) => void;
}

export function NoteGrid({ notes, rows, first, limit, length, onChange }: NoteGridProps) {
  return (
    <div className="step-grid notes">
      {rows.map((midi) => (
        <div key={midi} className="step-row">
          <span className="step-name">{pitchName(midi)}</span>
          {Array.from({ length: STEPS_PER_BAR }, (_, k) => {
            const note = noteAt(notes, midi, first + k);
            const look = `${Math.floor(k / STEPS_PER_BEAT) % 2 ? " offbeat" : ""}${note && note.step < first + k ? " held" : ""}`;
            return (
              <button
                key={k}
                type="button"
                className={`step-cell${look}`}
                aria-pressed={Boolean(note)}
                aria-label={`${pitchName(midi)}, case ${k + 1}`}
                onClick={() => onChange(toggleNote(notes, midi, first + k, length, limit))}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}
