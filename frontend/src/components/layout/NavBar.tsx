import { NavLink } from "react-router-dom";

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
      <NavLink to="/composer" className="nav-link">
        Composer
      </NavLink>
    </div>
  );
}

export function NavBar() {
  return (
    <nav className="nav">
      <Brand />
      <NavLinks />
    </nav>
  );
}
