import { useState } from "react";
import { presetName, type StudioFont } from "../../../api/studio";
import { halfTones, STEPS_PER_BAR } from "../../../audio/drumGrid";
import type { ScoreNote } from "../../../audio/hum/rhythm";
import { clampLow, lowOf, pitchRows, type Scale } from "../../../audio/noteGrid";
import { ConfirmModal } from "../../../components/Modal";
import { Choices } from "../../console/controls/Choices";
import { Slider } from "../../console/finalize/Slider";
import { InstrumentSelect } from "./InstrumentSelect";
import { NoteGrid } from "./NoteGrid";
import { MAX_TRACKS } from "./song";
import type { StudioChoices, TrackPattern, Voicing } from "./useChoices";

const MELODY = 0;
const BASS_PROGRAM = 32;
const MAX_VOLUME = 1.5;
const OCTAVE = 12;
const MAX_TUNE = 2 * OCTAVE;

interface InstrumentPanelProps {
  fonts: StudioFont[];
  choices: StudioChoices;
  onChoices: (choices: StudioChoices) => void;
  score: ScoreNote[];
  from: number;
  steps: number;
  scale: Scale;
  edited: boolean;
  onScore: (notes: ScoreNote[] | null) => void;
}

export function InstrumentPanel({ fonts, choices, onChoices, score, from, steps, scale, edited, onScore }: InstrumentPanelProps) {
  const [current, setCurrent] = useState(MELODY);
  const [bar, setBar] = useState(0);
  const [low, setLow] = useState(() => lowOf(score, scale));
  const [length, setLength] = useState(2);
  const [chromatic, setChromatic] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const track = choices.tracks.find((t) => t.id === current);
  const voicing: Voicing = track ?? choices.melody;
  const notes = track ? track.notes : score;
  const base = track ? 0 : from;
  const sung = Math.max(steps, ...score.map((n) => n.step + n.steps - from));
  const bars = track ? track.bars : Math.max(1, Math.ceil(sung / STEPS_PER_BAR));
  const shown = Math.min(bar, bars - 1);
  const limit = base + bars * STEPS_PER_BAR;

  const open = (id: number, opening: number) => {
    setCurrent(id);
    setBar(0);
    setLow(opening);
  };
  const change = (part: Partial<TrackPattern>) =>
    onChoices(
      track
        ? { ...choices, tracks: choices.tracks.map((t) => (t.id === track.id ? { ...t, ...part } : t)) }
        : { ...choices, melody: { ...choices.melody, ...part } },
    );
  const add = () => {
    const id = Math.max(MELODY, ...choices.tracks.map((t) => t.id)) + 1;
    const instrument = { soundfont: choices.melody.instrument.soundfont, bank: 0, program: BASS_PROGRAM };
    onChoices({ ...choices, tracks: [...choices.tracks, { id, instrument, bars: 2, notes: [], volume: 1, muted: false }] });
    open(id, clampLow(36 + scale.tonic));
  };
  const confirm = () => {
    if (!track) return onScore(null);
    onChoices({ ...choices, tracks: choices.tracks.filter((t) => t.id !== track.id) });
    open(MELODY, lowOf(score, scale));
  };

  return (
    <section className="share">
      <h3>Instruments</h3>
      <div className="share-actions" role="group" aria-label="Instrument à modifier">
        <button type="button" className={`cs-in${track ? "" : " active"}`} aria-pressed={!track} onClick={() => open(MELODY, lowOf(score, scale))}>
          1. Mélodie
        </button>
        {choices.tracks.map((t, i) => (
          <button key={t.id} type="button" className={`cs-in${t === track ? " active" : ""}`} aria-pressed={t === track} onClick={() => open(t.id, lowOf(t.notes, scale))}>
            {i + 2}. {presetName(fonts, t.instrument)}
          </button>
        ))}
        {choices.tracks.length < MAX_TRACKS && (
          <button type="button" className="cs-in" onClick={add}>
            + Ajouter un instrument
          </button>
        )}
      </div>
      <InstrumentSelect label="Son" fonts={fonts} drums={false} value={voicing.instrument} onPick={(instrument) => change({ instrument })} />
      <Slider label="Volume" value={voicing.volume} max={MAX_VOLUME} step={0.05} format={(v) => `${Math.round(v * 100)} %`} onChange={(volume) => change({ volume })} />
      <Slider label="Hauteur" value={voicing.tune ?? 0} min={-MAX_TUNE} max={MAX_TUNE} step={1} format={halfTones} onChange={(tune) => change({ tune })} />
      <div className="share-actions">
        <button type="button" className={`cs-in${voicing.muted ? " active" : ""}`} aria-pressed={voicing.muted} onClick={() => change({ muted: !voicing.muted })}>
          Muet
        </button>
        {(track || edited) && (
          <button type="button" className="cs-in" onClick={() => setConfirming(true)}>
            {track ? "Supprimer l'instrument" : "Revenir à ma voix"}
          </button>
        )}
      </div>
      {track && (
        <div className="share-actions" role="group" aria-label="Longueur du motif de l'instrument">
          <Choices
            options={[
              ["Motif de 1 mesure", 1],
              ["2 mesures", 2],
              ["4 mesures", 4],
            ]}
            value={track.bars}
            onPick={(value) => change({ bars: value })}
          />
        </div>
      )}
      <div className="share-actions" role="group" aria-label="Durée des notes posées">
        <Choices
          options={[
            ["Note 1/16", 1],
            ["1/8", 2],
            ["1/4", 4],
            ["1/2", 8],
          ]}
          value={length}
          onPick={setLength}
        />
      </div>
      <div className="share-actions">
        <button type="button" className="cs-in" onClick={() => setLow(clampLow(low - OCTAVE))}>
          Voir plus grave
        </button>
        <button type="button" className="cs-in" onClick={() => setLow(clampLow(low + OCTAVE))}>
          Voir plus aigu
        </button>
        <button type="button" className={`cs-in${chromatic ? " active" : ""}`} aria-pressed={chromatic} onClick={() => setChromatic(!chromatic)}>
          Toutes les notes
        </button>
      </div>
      <div className="share-actions step-pages">
        <button type="button" className="cs-in" disabled={shown === 0} onClick={() => setBar(shown - 1)}>
          Précédente
        </button>
        <span>
          Mesure {shown + 1} sur {bars}
        </span>
        <button type="button" className="cs-in" disabled={shown === bars - 1} onClick={() => setBar(shown + 1)}>
          Suivante
        </button>
      </div>
      <NoteGrid notes={notes} rows={pitchRows(low, scale, chromatic, notes)} first={base + shown * STEPS_PER_BAR} limit={limit} length={length} onChange={(next) => (track ? change({ notes: next }) : onScore(next))} />
      <ConfirmModal
        open={confirming}
        title={track ? "Supprimer l'instrument ?" : "Revenir à ta voix ?"}
        confirmLabel={track ? "Supprimer" : "Revenir"}
        onClose={() => setConfirming(false)}
        onConfirm={confirm}
      >
        {track ? "Son motif sera effacé." : "Tes retouches de la mélodie seront effacées."}
      </ConfirmModal>
    </section>
  );
}
