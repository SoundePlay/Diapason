import { NavLink } from "react-router-dom";
import { Flame } from "lucide-react";
import { getLevelInfo, getStreakDays } from "../../state/sessionScore";

function Brand() {
  return (
    <NavLink to="/" className="brand">
      <svg className="icon" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" style={{ stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round", strokeLinejoin: "round", fill: "none" }}>
        <path d="M8 3v9a4 4 0 0 0 8 0V3" />
        <line x1="12" y1="16" x2="12" y2="21" />
      </svg>
      <span className="brand-name">Diapason</span>
    </NavLink>
  );
}

function NavLinks() {
  return (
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
  );
}

function Progress() {
  const { level } = getLevelInfo();
  return (
    <div className="nav-right">
      <span className="pill" title="Jours de série">
        <Flame className="icon" size={15} />
        {getStreakDays()}
      </span>
      <span className="pill">Niv. {level}</span>
    </div>
  );
}

export function NavBar() {
  return (
    <nav className="nav">
      <Brand />
      <NavLinks />
      <Progress />
    </nav>
  );
}
