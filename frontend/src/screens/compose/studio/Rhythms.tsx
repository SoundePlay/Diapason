import { useEffect, useState, type FormEvent } from "react";
import { drumMidi, isRhythm, readDrumMidi, withRhythm, type Rhythm } from "../../../audio/drumMidi";
import type { DrumPattern } from "../../../audio/drumGrid";
import { AddedList } from "../../../components/AddedList";
import { FilePick } from "../../../components/FilePick";
import { download } from "../../console/share/download";

const KEY = "diapason-rhythms";

type Saved = Rhythm & { name: string };

function restore(): Saved[] {
  try {
    return (JSON.parse(localStorage.getItem(KEY)!) as Saved[]).filter(isRhythm);
  } catch {
    return [];
  }
}

export function Rhythms({ pattern, bpm, onPattern }: { pattern: DrumPattern; bpm: number; onPattern: (pattern: DrumPattern) => void }) {
  const [saved, setSaved] = useState(restore);
  const [name, setName] = useState("");
  const [status, setStatus] = useState("");
  useEffect(() => localStorage.setItem(KEY, JSON.stringify(saved)), [saved]);
  const keep = (title: string, { bars, rows }: Rhythm) =>
    setSaved((all) => [...all.filter((r) => r.name !== title), { name: title, bars, rows: rows.map(({ key, steps }) => ({ key, steps })) }]);
  const save = (e: FormEvent) => {
    e.preventDefault();
    keep(name.trim(), pattern);
    setName("");
  };
  const load = async (file: File) => {
    try {
      const { rhythm, cut } = readDrumMidi(new Uint8Array(await file.arrayBuffer()));
      keep(file.name.replace(/\.midi?$/i, ""), rhythm);
      onPattern(withRhythm(pattern, rhythm));
      setStatus(cut ? "Seules les 2 premières mesures sont gardées." : "");
    } catch (error) {
      setStatus((error as Error).message);
    }
  };
  return (
    <details>
      <summary>Mes rythmes ({saved.length})</summary>
      <AddedList
        label="Rythmes enregistrés"
        names={saved.map((r) => r.name)}
        warning="Ce rythme enregistré sera perdu."
        onPick={(title) => onPattern(withRhythm(pattern, saved.find((r) => r.name === title)!))}
        onRemove={(title) => setSaved((all) => all.filter((r) => r.name !== title))}
      />
      <form className="chat-form" onSubmit={save}>
        <input type="text" aria-label="Nom du rythme" placeholder="Nom du rythme" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
        <button type="submit" className="btn-secondary" disabled={!name.trim()}>
          Enregistrer
        </button>
      </form>
      <FilePick label="Importer un rythme (MIDI)" accept=".mid,.midi" onPick={(file) => void load(file)} />
      <div className="own-tracks">
        <button type="button" className="btn-secondary" onClick={() => download("diapason-rythme.mid", new Blob([drumMidi(pattern, bpm)], { type: "audio/midi" }))}>
          Exporter ce rythme (MIDI)
        </button>
      </div>
      <p role="status">{status}</p>
    </details>
  );
}
