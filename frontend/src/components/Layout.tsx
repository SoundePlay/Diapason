import { NavLink, Outlet } from "react-router-dom";
import { Flame } from "lucide-react";
import { getLevelInfo, getStreakDays } from "../state/sessionScore";

export function Layout() {
  const streak = getStreakDays();
  const { level } = getLevelInfo();

  return (
    <div className="app-shell">
      <nav className="nav">
        <NavLink to="/" className="brand">
          <svg className="icon" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" style={{ stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round", strokeLinejoin: "round", fill: "none" }}>
            <path d="M8 3v9a4 4 0 0 0 8 0V3" />
            <line x1="12" y1="16" x2="12" y2="21" />
          </svg>
          <span className="brand-name">Diapason</span>
        </NavLink>

        <div className="nav-links">
          <NavLink to="/" end className="nav-link">
            Entraînement
          </NavLink>
          <NavLink to="/console" className="nav-link">
            Console
          </NavLink>
          <span className="nav-link nav-link--inert">Statistiques</span>
          <span className="nav-link nav-link--inert">Classement</span>
        </div>

        <div className="nav-right">
          <span className="pill" title="Jours de série">
            <Flame className="icon" size={15} />
            {streak}
          </span>
          <span className="pill">Niv. {level}</span>
        </div>
      </nav>

      <main className="app-main">
        <Outlet />
      </main>
      <footer className="app-footer">
        <NavLink to="/credits">Crédits des sons</NavLink>
      </footer>
    </div>
  );
}
