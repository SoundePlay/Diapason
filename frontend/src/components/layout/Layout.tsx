import { NavLink, Outlet } from "react-router-dom";
import { NavBar } from "./NavBar";

export function Layout() {
  return (
    <div className="app-shell">
      <NavBar />

      <main className="app-main">
        <Outlet />
      </main>
      <footer className="app-footer">
        <NavLink to="/credits">Crédits des sons</NavLink>
      </footer>
    </div>
  );
}
