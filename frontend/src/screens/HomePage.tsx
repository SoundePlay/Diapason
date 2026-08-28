import { Link } from "react-router-dom";
import type { ModuleInfo } from "../api/types";
import { ScoreBadge } from "../components/ScoreBadge";

export function HomePage({ modules }: { modules: ModuleInfo[] }) {
  return (
    <div className="home">
      <p className="home-intro">
        7 modules pour entraîner ton oreille : reconnaissance de tessiture, d'instruments et de rôles dans un
        mix, détection de présence, identification de fréquences, égalisation d'une batterie et pratique de la
        compression. Aucun compte requis — ta progression reste dans ce navigateur.
      </p>
      <div className="module-grid">
        {modules.map((m) => (
          <Link key={m.id} to={`/${m.id}`} className="module-card">
            <h3>{m.title}</h3>
            <p>{m.description}</p>
            <ScoreBadge moduleId={m.id} />
          </Link>
        ))}
      </div>
    </div>
  );
}
