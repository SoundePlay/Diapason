import { Link } from "react-router-dom";
import { ChevronRight, Play, SlidersVertical } from "lucide-react";
import type { ModuleInfo } from "../api/types";
import { ScoreBadge } from "../components/ScoreBadge";
import { MODULE_ICON } from "../moduleMeta";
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
              const Icon = MODULE_ICON[m.id];
              return (
                <Link key={m.id} to={`/${m.id}`} className="row">
                  <div className="tile">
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
          <Link to="/frequency-id" className="promo-btn">
            Voir le défi <ChevronRight className="icon" size={14} />
          </Link>
          <svg className="promo-art" width="120" height="90" viewBox="0 0 120 90">
            <polyline points="0,50 25,50 40,70 55,30 70,65 85,25 100,55 120,55" fill="none" stroke="var(--nav-bg-soft)" strokeWidth="3" />
            <polyline points="0,60 20,60 30,20 45,80 60,10 75,55 90,40 120,40" fill="none" stroke="var(--accent)" strokeWidth="3" />
          </svg>
        </div>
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
      </div>
    </div>
  );
}

/** A small bank of channel faders — the console is what the app trains for. */
function FaderArt() {
  const caps = [62, 38, 80, 50, 70];
  return (
    <svg className="fader-art" viewBox="0 0 170 140" width="170" height="140" aria-hidden="true">
      {caps.map((y, i) => {
        const x = 17 + i * 34;
        return (
          <g key={i}>
            <line x1={x} y1="14" x2={x} y2="126" stroke="var(--border)" strokeWidth="4" strokeLinecap="round" />
            <rect x={x - 12} y={y - 7} width="24" height="14" rx="3" fill={i === 1 ? "var(--accent-strong)" : "var(--nav-bg)"} />
            <line x1={x - 7} y1={y} x2={x + 7} y2={y} stroke="#fff" strokeWidth="1.5" opacity="0.7" />
          </g>
        );
      })}
    </svg>
  );
}
