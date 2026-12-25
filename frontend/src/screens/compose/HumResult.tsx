import { useEffect, useMemo, useState } from "react";
import type { StudioFont } from "../../api/studio";
import { PITCH_NAMES } from "../../audio/hum/key";
import { toMidiFile } from "../../audio/hum/midi";
import { firstBar, fitGrid, quantize, type ScoreNote } from "../../audio/hum/rhythm";
import type { Transcription } from "../../audio/hum/transcribe";
import type { Sound } from "../../audio/Preview";
import { PreviewButtons } from "../../components/PreviewButtons";
import { Choices } from "../console/controls/Choices";
import { download } from "../console/share/download";
import { mix, renderNotes } from "./render";
import { PianoRoll } from "./PianoRoll";
import { StudioPanel } from "./studio/StudioPanel";

type Side = "voice" | "notes" | "both";

const SIDES: [Side, string][] = [
  ["voice", "Ma voix"],
  ["notes", "Les notes"],
  ["both", "Les deux"],
];

const MIN_BPM = 40;
const MAX_BPM = 240;

export interface Take {
  channels: Float32Array[];
  transcription: Transcription;
}

function useSound({ channels }: Take, score: ReturnType<typeof quantize>, grid: ReturnType<typeof fitGrid>) {
  const [sound, setSound] = useState<Sound<Side> | null>(null);
  useEffect(() => {
    let live = true;
    void renderNotes(score, grid, channels[0].length).then((notes) => live && setSound({ voice: channels, notes, both: mix(channels, notes) }));
    return () => {
      live = false;
    };
  }, [channels, score, grid]);
  return sound;
}

function Tempo({ bpm, onChange }: { bpm: number; onChange: (bpm: number) => void }) {
  const set = (value: number) => value >= MIN_BPM && value <= MAX_BPM && onChange(Math.round(value * 10) / 10);
  return (
    <div className="share-actions compose-tempo">
      <input type="number" aria-label="Tempo en BPM" min={MIN_BPM} max={MAX_BPM} step={1} value={bpm} onChange={(e) => set(Number(e.target.value))} />
      <span>BPM</span>
      <button type="button" className="cs-in" onClick={() => set(bpm / 2)}>
        Moitié
      </button>
      <button type="button" className="cs-in" onClick={() => set(bpm * 2)}>
        Double
      </button>
    </div>
  );
}

export function HumResult({ take, fonts, onFonts }: { take: Take; fonts: StudioFont[] | null; onFonts: (fonts: StudioFont[]) => void }) {
  const { notes, keys, grid: detected, tuningCents } = take.transcription;
  const [bpm, setBpm] = useState(detected.bpm);
  const [keyIndex, setKeyIndex] = useState(0);
  const grid = useMemo(() => (bpm === detected.bpm ? detected : fitGrid(notes, bpm, false)), [bpm, detected, notes]);
  const quantized = useMemo(() => quantize(notes, grid), [notes, grid]);
  const [edits, setEdits] = useState<{ bpm: number; notes: ScoreNote[] } | null>(null);
  const edited = edits?.bpm === grid.bpm;
  const score = edited ? edits.notes : quantized;
  const from = firstBar(quantized);
  const sound = useSound(take, score, grid);
  const key = keys[keyIndex];
  if (!quantized.length) return <p role="status">Aucune note trouvée. Fredonne plus près du micro, sans musique derrière.</p>;
  return (
    <>
      <section className="share">
        <h3>Tempo</h3>
        <p className="exercise-sub">Trouvé : {detected.bpm} BPM. Si ça semble deux fois trop lent ou trop rapide, choisis Moitié ou Double.</p>
        <Tempo bpm={bpm} onChange={setBpm} />
        {edits && !edited && <p className="exercise-sub">Tes retouches de la mélodie sont gardées à {edits.bpm} BPM.</p>}
      </section>
      <section className="share">
        <h3>Tonalité</h3>
        <div className="share-actions">
          <Choices options={keys.slice(0, 3).map((k, i): [string, number] => [k.name, i])} value={keyIndex} onPick={setKeyIndex} />
        </div>
        <p className="exercise-sub">
          Justesse : ta voix est {Math.abs(tuningCents)} centièmes de demi-ton {tuningCents >= 0 ? "au-dessus" : "en dessous"} du La 440.
        </p>
      </section>
      <section className="share">
        <h3>Notes</h3>
        <PianoRoll score={score} />
        <p className="compose-names">{score.map((n) => PITCH_NAMES[n.midi % 12]).join(" ")}</p>
      </section>
      <section className="share">
        <h3>Écouter et exporter</h3>
        {sound ? <PreviewButtons sides={SIDES} sound={sound} label="Écouter" /> : <p role="status">Préparation du son…</p>}
        <button type="button" className="btn-secondary" onClick={() => download("diapason-melodie.mid", new Blob([toMidiFile([{ notes: score }], grid.bpm, key, from)], { type: "audio/midi" }))}>
          Télécharger la mélodie (MIDI)
        </button>
      </section>
      {fonts && <StudioPanel
          fonts={fonts}
          onFonts={onFonts}
          take={take}
          score={score}
          from={from}
          bpm={grid.bpm}
          origin={grid.origin}
          scale={key}
          keyName={key.name}
          edited={edited}
          onScore={(next) => setEdits(next && { bpm: grid.bpm, notes: next })}
        />}
    </>
  );
}
