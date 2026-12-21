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
          <svg className="icon" width="24" height="24" viewBox="0 0 24 24" style={{ stroke: "url(#logoGrad)", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", fill: "none" }}>
            <defs>
              <linearGradient id="logoGrad" x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" stopColor="oklch(56% 0.16 255)" />
                <stop offset="50%" stopColor="oklch(65% 0.15 150)" />
                <stop offset="100%" stopColor="oklch(62% 0.19 25)" />
              </linearGradient>
            </defs>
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
          <span className="pill pill--flame">
            <Flame className="icon" size={15} />
            {streak}
          </span>
          <span className="pill">Niv. {level}</span>
        </div>
      </nav>
      <div className="spectrum-strip" />

      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}
