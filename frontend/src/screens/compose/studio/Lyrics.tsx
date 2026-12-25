import { useEffect, useState, type FormEvent } from "react";
import { countSyllables, rhymesOf, type Rhymes } from "../../../api/lyrics";
import { stepSeconds } from "../../../audio/hum/rhythm";
import { phraseAt, type Phrase } from "../../../audio/phrases";
import type { Sound } from "../../../audio/Preview";
import { PreviewButtons } from "../../../components/PreviewButtons";

const COUNT_DELAY_MS = 300;

interface LyricsProps {
  phrases: Phrase[];
  lines: string[];
  onLines: (lines: string[]) => void;
  sound: Sound<"all"> | null;
  origin: number;
  bpm: number;
}

export function Lyrics({ phrases, lines, onLines, sound, origin, bpm }: LyricsProps) {
  const [counts, setCounts] = useState<number[]>([]);
  const [time, setTime] = useState<number | null>(null);
  const [word, setWord] = useState("");
  const [rhymes, setRhymes] = useState<Rhymes[] | null>(null);
  const [error, setError] = useState("");
  const fail = (failure: Error) => setError(failure.message);
  useEffect(() => {
    let live = true;
    const wait = setTimeout(() => {
      countSyllables(lines).then((next) => live && setCounts(next), fail);
    }, COUNT_DELAY_MS);
    return () => {
      live = false;
      clearTimeout(wait);
    };
  }, [lines]);
  const current = time === null ? -1 : phraseAt(phrases, (time - origin) / stepSeconds(bpm));
  const written = lines.reduce((last, line, i) => (line.trim() ? i + 1 : last), 0);
  const setLine = (at: number, text: string) => onLines(Array.from({ length: Math.max(lines.length, at + 1) }, (_, i) => (i === at ? text : (lines[i] ?? ""))));
  const search = (e: FormEvent) => {
    e.preventDefault();
    rhymesOf(word).then(setRhymes, fail);
  };
  return (
    <section className="share">
      <h3>Paroles</h3>
      <p className="exercise-sub">Une ligne par phrase de ta mélodie, une syllabe chantée par note. À droite : les syllabes écrites sur le nombre de notes.</p>
      <ol className="lyrics">
        {Array.from({ length: Math.max(phrases.length, written) }, (_, i) => (
          <li key={i} className={i === current ? "now" : undefined} aria-current={i === current || undefined}>
            <input type="text" aria-label={`Phrase ${i + 1}`} maxLength={200} value={lines[i] ?? ""} onChange={(e) => setLine(i, e.target.value)} />
            <span className={lines[i]?.trim() && counts[i] !== phrases[i]?.notes ? "off" : undefined}>{phrases[i] ? `${counts[i] ?? 0} / ${phrases[i].notes}` : "sans notes"}</span>
          </li>
        ))}
      </ol>
      {sound && <PreviewButtons sides={[["all", "Écouter avec les paroles"]]} sound={sound} label="Écouter les paroles" onTime={setTime} />}
      <form className="chat-form" onSubmit={search}>
        <input type="text" aria-label="Mot à faire rimer" placeholder="Rime avec…" maxLength={40} value={word} onChange={(e) => setWord(e.target.value)} />
        <button type="submit" className="btn-secondary" disabled={!word.trim()}>
          Chercher
        </button>
      </form>
      {rhymes?.map((group) => (
        <p key={group.syllables} className="exercise-sub">
          <strong>{group.syllables === 1 ? "1 syllabe" : `${group.syllables} syllabes`} :</strong> {group.words.join(", ")}
        </p>
      ))}
      {rhymes?.length === 0 && <p className="exercise-sub">Aucune rime : ce mot n'est pas dans le dictionnaire.</p>}
      <p className="exercise-sub">
        <small>
          Syllabes et rimes d'après{" "}
          <a href="http://www.lexique.org" target="_blank" rel="noreferrer">
            Lexique 3.83
          </a>{" "}
          (CC BY-SA 4.0).
        </small>
      </p>
      <p role="status">{error}</p>
    </section>
  );
}
