import { useMemo, useState } from "react";
import type { StudioFont } from "../../../api/studio";
import { place } from "../../../audio/clips";
import { halfTones, MOTIF_NAMES, STEPS_PER_BAR, withMotif, type DrumPattern, type DrumRow } from "../../../audio/drumGrid";
import { stepSeconds, type ScoreNote } from "../../../audio/hum/rhythm";
import { RATE } from "../../../audio/master";
import type { Scale } from "../../../audio/noteGrid";
import { phrasesOf } from "../../../audio/phrases";
import { encodeWav } from "../../../audio/wav";
import { PreviewButtons } from "../../../components/PreviewButtons";
import { Choices } from "../../console/controls/Choices";
import { download } from "../../console/share/download";
import { Slider } from "../../console/finalize/Slider";
import type { Take } from "../HumResult";
import type { Layer } from "./arrange";
import { ChatPanel } from "./ChatPanel";
import { DrumGrid } from "./DrumGrid";
import { InstrumentPanel } from "./InstrumentPanel";
import { InstrumentSelect } from "./InstrumentSelect";
import { Lyrics } from "./Lyrics";
import { Rhythms } from "./Rhythms";
import { withKnownSounds } from "./song";
import { SoundBanks } from "./SoundBanks";
import { useArrangement } from "./useArrangement";
import { useChoices } from "./useChoices";

type Side = "loop" | "all";

const MAX_VOICE_TUNE = 12;
const NO_LYRICS: string[] = [];

const SIDES: [Side, string][] = [
  ["loop", "Motifs en boucle"],
  ["all", "Tout le morceau"],
];

const fileName = (name: string, i: number) =>
  `${String(i + 1).padStart(2, "0")}-${name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")}.wav`;

const downloadAll = (layers: Layer[], length: number) => layers.forEach((l, i) => download(fileName(l.name, i), encodeWav(place(l.hits, length), RATE)));

interface StudioPanelProps {
  fonts: StudioFont[];
  onFonts: (fonts: StudioFont[]) => void;
  take: Take;
  score: ScoreNote[];
  from: number;
  bpm: number;
  origin: number;
  scale: Scale;
  keyName: string;
  edited: boolean;
  onScore: (notes: ScoreNote[] | null) => void;
}

export function StudioPanel({ fonts, onFonts, take, score, from, bpm, origin, scale, keyName, edited, onScore }: StudioPanelProps) {
  const [saved, setChoices] = useChoices();
  const choices = useMemo(() => withKnownSounds(saved, fonts), [saved, fonts]);
  const [selected, setSelected] = useState(0);
  const { pattern, kit, voiceTune = 0 } = choices;
  const { result, error } = useArrangement({ ...choices, fonts, take, score, from, bpm, origin });
  const steps = Math.ceil((take.channels[0].length / RATE - origin) / stepSeconds(bpm)) - from;
  const setPattern = (next: DrumPattern) => setChoices({ ...choices, pattern: next });
  const setRow = (row: number, change: Partial<DrumRow>) => setPattern({ ...pattern, rows: pattern.rows.map((r, i) => (i === row ? { ...r, ...change } : r)) });
  const bars = Math.max(1, Math.ceil(steps / STEPS_PER_BAR));
  return (
    <>
      <section className="share">
        <h3>Demander à l'IA</h3>
        <ChatPanel fonts={fonts} choices={choices} onChoices={setChoices} score={score} from={from} bars={bars} bpm={bpm} keyName={keyName} edited={edited} onScore={onScore} />
      </section>
      <InstrumentPanel fonts={fonts} choices={choices} onChoices={setChoices} score={score} from={from} steps={steps} scale={scale} edited={edited} onScore={onScore} />
      <section className="share">
        <h3>Batterie</h3>
        <InstrumentSelect label="Kit" fonts={fonts} drums value={kit} onPick={(value) => setChoices({ ...choices, kit: value })} />
        <div className="share-actions" role="group" aria-label="Motifs tout prêts">
          {MOTIF_NAMES.map((motif) => (
            <button key={motif} type="button" className="cs-in" onClick={() => setPattern({ ...pattern, rows: withMotif(motif, pattern.rows) })}>
              {motif}
            </button>
          ))}
        </div>
        <div className="share-actions" role="group" aria-label="Longueur du motif">
          <Choices
            options={[
              ["1 mesure", 1],
              ["2 mesures", 2],
            ]}
            value={pattern.bars}
            onPick={(bars) => setPattern({ ...pattern, bars })}
          />
        </div>
        <DrumGrid pattern={pattern} selected={selected} onSelect={setSelected} onChange={setRow} />
        <Rhythms pattern={pattern} bpm={bpm} onPattern={setPattern} />
      </section>
      <SoundBanks fonts={fonts} onFonts={onFonts} />
      <section className="share">
        <h3>Multipiste</h3>
        <Slider label="Hauteur de ta voix" value={voiceTune} min={-MAX_VOICE_TUNE} max={MAX_VOICE_TUNE} step={1} format={halfTones} onChange={(next) => setChoices({ ...choices, voiceTune: next })} />
        <p className="exercise-sub">Ta voix monte ou descend sans changer de vitesse. 12 demi-tons font une octave : elle reste juste avec les instruments.</p>
        {result ? <PreviewButtons sides={SIDES} sound={result.sound} label="Écouter le multipiste" looping="loop" /> : !error && <p role="status">Préparation des instruments…</p>}
        <p role="status">{error}</p>
        {result && (
          <button type="button" className="btn-secondary" onClick={() => downloadAll(result.layers, result.length)}>
            Télécharger les {result.layers.length} pistes (WAV)
          </button>
        )}
      </section>
      <Lyrics phrases={phrasesOf(score)} lines={choices.lyrics ?? NO_LYRICS} onLines={(lyrics) => setChoices({ ...choices, lyrics })} sound={result?.sound ?? null} origin={origin} bpm={bpm} />
    </>
  );
}
