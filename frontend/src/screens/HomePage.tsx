import { Link } from "react-router-dom";
import { ChevronRight, Play } from "lucide-react";
import type { ModuleInfo } from "../api/types";
import { ScoreBadge } from "../components/ScoreBadge";
import { MODULE_META } from "../moduleMeta";
import { getOverallStats, getStreakDays, getLevelInfo } from "../state/sessionScore";

export function HomePage({ modules }: { modules: ModuleInfo[] }) {
  const { totalAttempts, averageScorePercent } = getOverallStats();
  const streak = getStreakDays();
  const { level, attemptsToNext } = getLevelInfo();
  const firstModule = modules[0];

  return (
    <div className="home-container">
      <div className="main-col">
        <div className="hero-card">
          <div>
            <h1 className="hero-title">Commence ton entraînement du jour</h1>
            <p className="hero-sub">
              10 minutes suffisent pour progresser. Aucun compte requis — ta progression reste dans ce navigateur.
            </p>
            {firstModule && (
              <Link to={`/${firstModule.id}`} className="btn-primary">
                <Play className="icon" size={16} />
                Démarrer l'entraînement
              </Link>
            )}
          </div>
          <Mascot />
        </div>

        <div className="stat-strip">
          <div className="stat">
            <div className="stat-value">{averageScorePercent}%</div>
            <div className="stat-label">Score moyen</div>
          </div>
          <div className="stat-div" />
          <div className="stat">
            <div className="stat-value">{totalAttempts}</div>
            <div className="stat-label">Exercices</div>
          </div>
          <div className="stat-div" />
          <div className="stat">
            <div className="stat-value">{streak}</div>
            <div className="stat-label">Jours de série</div>
          </div>
          <div className="stat-div" />
          <div className="stat">
            <div className="stat-value">Niveau {level}</div>
            <div className="stat-label">{attemptsToNext} exercices avant niv. {level + 1}</div>
          </div>
        </div>

        <div>
          <h2 className="section-title">Modules d'entraînement</h2>
          <div className="list">
            {modules.map((m) => {
              const meta = MODULE_META[m.id];
              const Icon = meta.icon;
              return (
                <Link key={m.id} to={`/${m.id}`} className="row">
                  <div className={`tile ${meta.tileClass}`}>
                    <Icon className="icon" size={26} />
                  </div>
                  <div className="row-body">
                    <p className="row-title">{m.title}</p>
                    <p className="row-desc">{m.description}</p>
                  </div>
                  <div className="row-right">
                    <ScoreBadge moduleId={m.id} />
                    <span className="enter-btn">Continuer</span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      <div className="side-col">
        <div className="promo">
          <p className="promo-title">Défi du jour</p>
          <p className="promo-sub">Enchaîne 5 exercices d'identification de fréquences sans erreur.</p>
          <Link to="/frequency-id" className="promo-btn" style={{ background: "oklch(58% 0.15 235)" }}>
            Voir le défi <ChevronRight className="icon" size={14} />
          </Link>
          <svg className="promo-art" width="120" height="90" viewBox="0 0 120 90">
            <polyline points="0,60 20,60 30,20 45,80 60,10 75,55 90,40 120,40" fill="none" stroke="oklch(70% 0.17 25)" strokeWidth="3" />
            <polyline points="0,50 25,50 40,70 55,30 70,65 85,25 100,55 120,55" fill="none" stroke="oklch(70% 0.15 195)" strokeWidth="3" opacity="0.7" />
          </svg>
        </div>
        <div className="promo">
          <p className="promo-title">Classement de la semaine</p>
          <p className="promo-sub">Bientôt disponible : compare ta progression avec les autres étudiants.</p>
          <span className="promo-btn" style={{ background: "oklch(68% 0.15 55)", opacity: 0.6 }}>
            Bientôt <ChevronRight className="icon" size={14} />
          </span>
          <svg className="promo-art" width="110" height="80" viewBox="0 0 110 80">
            <rect x="10" y="40" width="24" height="35" rx="3" fill="oklch(45% 0.02 258)" />
            <rect x="40" y="20" width="24" height="55" rx="3" fill="oklch(60% 0.15 55)" />
            <rect x="70" y="50" width="24" height="25" rx="3" fill="oklch(45% 0.02 258)" />
          </svg>
        </div>
      </div>
    </div>
  );
}

/** Diapason's mascot: a little smiling headphone character — the "fun"
 * touch, original artwork (not a copy of any reference site's imagery). */
function Mascot() {
  return (
    <div className="mascot-wrap">
      <svg viewBox="0 0 200 200" width="150" height="150">
        <g transform="translate(10,10)" opacity="0.18">
          <rect x="40" y="60" width="120" height="110" rx="28" fill="#000" />
          <circle cx="50" cy="75" r="18" fill="#000" />
          <circle cx="150" cy="75" r="18" fill="#000" />
        </g>
        <path d="M50 70 Q100 6 150 70" stroke="oklch(50% 0.18 25)" strokeWidth="14" fill="none" strokeLinecap="round" />
        <circle cx="50" cy="75" r="18" fill="oklch(50% 0.18 25)" />
        <circle cx="150" cy="75" r="18" fill="oklch(50% 0.18 25)" />
        <rect x="40" y="60" width="120" height="110" rx="28" fill="oklch(62% 0.19 25)" />
        <rect x="62" y="92" width="76" height="52" rx="12" fill="#fff" />
        <circle cx="82" cy="112" r="6" fill="oklch(21% 0.02 258)" />
        <circle cx="118" cy="112" r="6" fill="oklch(21% 0.02 258)" />
        <path d="M80 128 Q100 140 120 128" stroke="oklch(21% 0.02 258)" strokeWidth="4" fill="none" strokeLinecap="round" />
        <line x1="100" y1="42" x2="100" y2="58" stroke="oklch(50% 0.18 25)" strokeWidth="6" strokeLinecap="round" />
        <circle cx="100" cy="36" r="8" fill="oklch(50% 0.18 25)" />
      </svg>
    </div>
  );
}
