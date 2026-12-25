import { useDeferredValue, useMemo, useState } from "react";
import { cut, finish, measure, RATE } from "../../../audio/master";
import { encodeWav } from "../../../audio/wav";
import { PreviewButtons } from "../../../components/PreviewButtons";
import { Choices } from "../controls/Choices";
import { Help } from "../help/Help";
import { download } from "../share/download";
import { FinishWave } from "./FinishWave";
import { Slider } from "./Slider";

const SIDES: ["before" | "after", string][] = [
  ["before", "Écouter avant"],
  ["after", "Écouter après"],
];

const TARGETS: [string, number | null][] = [
  ["Streaming −14 LUFS", -14],
  ["Radio, télé −23 LUFS", -23],
  ["Sans changement", null],
];
const MIN_SECONDS = 1;
const MAX_FADE = 10;

const tenths = (v: number) => `${v.toFixed(1)} s`;
const time = (v: number) => `${Math.floor(v / 60)}:${(v % 60).toFixed(1).padStart(4, "0")}`;
const level = ({ lufs, peakDb }: { lufs: number; peakDb: number }) =>
  `${Number.isFinite(lufs) ? lufs.toFixed(1) : "−∞"} LUFS · crête ${peakDb.toFixed(1)} dB`;

export function Finisher({ source }: { source: Float32Array[] }) {
  const duration = source[0].length / RATE;
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(duration);
  const [fades, setFades] = useState({ fadeIn: 0, fadeOut: 0 });
  const [target, setTarget] = useState<number | null>(-14);
  const maxFade = Math.min(MAX_FADE, (end - start) / 2);
  const fadeIn = Math.min(fades.fadeIn, maxFade);
  const fadeOut = Math.min(fades.fadeOut, maxFade);

  const from = useDeferredValue(start);
  const to = useDeferredValue(end);
  const deferredIn = useDeferredValue(fadeIn);
  const deferredOut = useDeferredValue(fadeOut);
  const deferredTarget = useDeferredValue(target);
  const raw = useMemo(() => cut(source, from, to), [source, from, to]);
  const before = useMemo(() => measure(raw), [raw]);
  const after = useMemo(() => finish(raw, { fadeIn: deferredIn, fadeOut: deferredOut, target: deferredTarget }), [raw, deferredIn, deferredOut, deferredTarget]);
  const sound = useMemo(() => ({ before: raw, after: after.channels }), [raw, after]);

  return (
    <>
      <section className="share">
        <h3>Début et fin</h3>
        <FinishWave samples={source[0]} duration={duration} start={start} end={end} fadeIn={fadeIn} fadeOut={fadeOut} />
        <Slider label="Début" value={start} max={duration} format={time} onChange={(v) => setStart(Math.max(0, Math.min(v, end - MIN_SECONDS)))} />
        <Slider label="Fin" value={end} max={duration} format={time} onChange={(v) => setEnd(Math.min(duration, Math.max(v, start + MIN_SECONDS)))} />
      </section>
      <section className="share">
        <h3>Fondus</h3>
        <Slider label="Entrée" value={fadeIn} max={maxFade} format={tenths} onChange={(v) => setFades({ fadeIn: v, fadeOut })} />
        <Slider label="Sortie" value={fadeOut} max={maxFade} format={tenths} onChange={(v) => setFades({ fadeIn, fadeOut: v })} />
      </section>
      <section className="share">
        <h3>
          Niveau final <Help topic="loudness" />
        </h3>
        <div className="share-actions" role="group" aria-label="Niveau final">
          <Choices options={TARGETS} value={target} onPick={setTarget} />
        </div>
        <dl className="finish-levels">
          <div>
            <dt>Avant</dt>
            <dd>{level(before)}</dd>
          </div>
          <div>
            <dt>Après</dt>
            <dd>{level(after)}</dd>
          </div>
        </dl>
        {after.capped && <p>La crête touche −1 dB avant la cible. Pour aller plus fort, ajoute le limiteur sur le Main dans la table.</p>}
      </section>
      <section className="share">
        <h3>Écouter et exporter</h3>
        <PreviewButtons sides={SIDES} sound={sound} label="Comparer" />
        <button type="button" className="btn-secondary" onClick={() => download("diapason-final.wav", encodeWav(after.channels, RATE))}>
          Télécharger (WAV)
        </button>
      </section>
    </>
  );
}
