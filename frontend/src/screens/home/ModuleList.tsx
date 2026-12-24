import { Link } from "react-router-dom";
import type { ModuleInfo } from "../../api/types";
import { ScoreBadge } from "../../components/ScoreBadge";
import { MODULE_ICON } from "../../moduleMeta";

function ModuleRow({ module }: { module: ModuleInfo }) {
  const Icon = MODULE_ICON[module.id];
  return (
    <Link to={`/${module.id}`} className="row">
      <div className="tile">
        <Icon className="icon" size={26} />
      </div>
      <div className="row-body">
        <p className="row-title">{module.title}</p>
        <p className="row-desc">{module.description}</p>
      </div>
      <div className="row-right">
        <ScoreBadge moduleId={module.id} />
        <span className="enter-btn">Continuer</span>
      </div>
    </Link>
  );
}

export function ModuleList({ modules }: { modules: ModuleInfo[] }) {
  return (
    <div>
      <h2 className="section-title">Modules d'entraînement</h2>
      <div className="list">
        {modules.map((m) => (
          <ModuleRow key={m.id} module={m} />
        ))}
      </div>
    </div>
  );
}
