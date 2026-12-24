import type { ModuleInfo } from "../../api/types";
import { HeroCard } from "./HeroCard";
import { ModuleList } from "./ModuleList";
import { Promos } from "./Promos";

export function HomePage({ modules }: { modules: ModuleInfo[] }) {
  return (
    <div className="home-container">
      <div className="main-col">
        <HeroCard firstModule={modules[0]} />
        <ModuleList modules={modules} />
      </div>
      <Promos />
    </div>
  );
}
