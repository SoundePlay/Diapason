import { useCredits, type Source } from "./useCredits";

const licenseName = (url: string) =>
  url.includes("publicdomain/zero") ? "CC0" : url.includes("/by/") ? "CC BY" : url;

function SourceList({ sources }: { sources: Source[] }) {
  if (!sources.length) return <p className="exercise-sub">Aucun extrait pour l'instant.</p>;
  return (
    <ul className="credits">
      {sources.map((s) => (
        <li key={s.file}>
          <a href={s.sourceUrl}>{s.file.split("/").pop()}</a> — {s.author} · {licenseName(s.license)}
        </li>
      ))}
    </ul>
  );
}

export function CreditsPage() {
  const sources = useCredits();
  return (
    <div className="console-page">
      <p className="exercise-crumb">Crédits</p>
      <h1 className="exercise-title">Sons utilisés</h1>
      <p className="exercise-sub">
        Les extraits audio viennent de <a href="https://freesound.org">Freesound</a>, sous licence CC0 (domaine public)
        ou CC BY (attribution). Merci à leurs auteurs. Tout le reste est synthétisé dans ton navigateur.
      </p>
      {sources && <SourceList sources={sources} />}
    </div>
  );
}
