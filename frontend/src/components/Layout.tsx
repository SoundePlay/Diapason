import { NavLink, Outlet } from "react-router-dom";
import type { ModuleInfo } from "../api/types";

export function Layout({ modules }: { modules: ModuleInfo[] }) {
  return (
    <div className="app-shell">
      <header className="app-header">
        <NavLink to="/" className="app-title">
          🎧 Diapason
        </NavLink>
        <p className="app-subtitle">Training auditif pour ingénieurs du son</p>
      </header>
      <div className="app-body">
        <nav className="app-nav">
          {modules.map((m) => (
            <NavLink key={m.id} to={`/${m.id}`} className="app-nav-link">
              {m.title}
            </NavLink>
          ))}
        </nav>
        <main className="app-main">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
