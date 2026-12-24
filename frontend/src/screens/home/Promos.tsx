import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";

function DailyChallenge() {
  return (
    <div className="promo">
      <p className="promo-title">Défi du jour</p>
      <p className="promo-sub">Enchaîne 5 exercices d'identification de fréquences sans erreur.</p>
      <Link to="/frequency-id" className="promo-btn">
        Voir le défi <ChevronRight className="icon" size={14} />
      </Link>
      <svg className="promo-art" width="120" height="90" viewBox="0 0 120 90">
        <polyline points="0,50 25,50 40,70 55,30 70,65 85,25 100,55 120,55" fill="none" stroke="var(--nav-bg-soft)" strokeWidth="3" />
        <polyline points="0,60 20,60 30,20 45,80 60,10 75,55 90,40 120,40" fill="none" stroke="var(--accent)" strokeWidth="3" />
      </svg>
    </div>
  );
}

export function Promos() {
  return (
    <div className="side-col">
      <DailyChallenge />
    </div>
  );
}
