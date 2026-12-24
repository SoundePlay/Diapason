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

function Leaderboard() {
  return (
    <div className="promo">
      <p className="promo-title">Classement de la semaine</p>
      <p className="promo-sub">Bientôt disponible : compare ta progression avec les autres étudiants.</p>
      <span className="promo-btn promo-btn--soon">
        Bientôt <ChevronRight className="icon" size={14} />
      </span>
      <svg className="promo-art" width="110" height="80" viewBox="0 0 110 80">
        <rect x="10" y="40" width="24" height="35" rx="3" fill="var(--nav-bg-soft)" />
        <rect x="40" y="20" width="24" height="55" rx="3" fill="oklch(40% 0.015 258)" />
        <rect x="70" y="50" width="24" height="25" rx="3" fill="var(--nav-bg-soft)" />
      </svg>
    </div>
  );
}

export function Promos() {
  return (
    <div className="side-col">
      <DailyChallenge />
      <Leaderboard />
    </div>
  );
}
