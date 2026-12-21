import { useEffect, useState } from "react";

/** One entry of public/audio/SOURCES.json, written by the backend importers. */
interface Source {
  file: string;
  sourceUrl: string;
  license: string;
  author: string;
}

const licenseName = (url: string) =>
  url.includes("publicdomain/zero") ? "CC0" : url.includes("/by/") ? "CC BY" : url;

/** Credits for every sample in the bank — CC BY requires naming the author. */
export function CreditsPage() {
  const [sources, setSources] = useState<Source[] | null>(null);
  useEffect(() => {
    fetch("/audio/SOURCES.json")
      .then((r) => r.json())
      .then(setSources)
      .catch(() => setSources([]));
  }, []);

  return (
    <div className="console-page">
      <p className="exercise-crumb">Crédits</p>
      <h1 className="exercise-title">Sons utilisés</h1>
      <p className="exercise-sub">
        Les extraits audio viennent de <a href="https://freesound.org">Freesound</a>, sous licence CC0 (domaine public)
        ou CC BY (attribution). Merci à leurs auteurs. Tout le reste est synthétisé dans ton navigateur.
      </p>
      {sources === null ? null : sources.length === 0 ? (
        <p className="exercise-sub">Aucun extrait pour l'instant.</p>
      ) : (
        <ul className="credits">
          {sources.map((s) => (
            <li key={s.file}>
              <a href={s.sourceUrl}>{s.file.split("/").pop()}</a> — {s.author} · {licenseName(s.license)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
