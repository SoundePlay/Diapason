import { Link } from "react-router-dom";
import { Play, SlidersVertical } from "lucide-react";
import type { ModuleInfo } from "../../api/types";
import { FaderArt } from "./FaderArt";

export function HeroCard({ firstModule }: { firstModule?: ModuleInfo }) {
  return (
    <div className="hero-card">
      <div>
        <h1 className="hero-title">Commence ton entraînement du jour</h1>
        <p className="hero-sub">
          10 minutes suffisent pour progresser. Aucun compte requis — ta progression reste dans ce navigateur.
        </p>
        <div className="hero-actions">
          {firstModule && (
            <Link to={`/${firstModule.id}`} className="btn-primary">
              <Play className="icon" size={16} />
              Démarrer l'entraînement
            </Link>
          )}
          <Link to="/console" className="btn-secondary">
            <SlidersVertical className="icon" size={16} />
            Ouvrir la console
          </Link>
        </div>
      </div>
      <FaderArt />
    </div>
  );
}
