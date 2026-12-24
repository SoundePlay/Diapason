import { accuracyPercent, getModuleStats } from "../state/sessionScore";
import type { ModuleId } from "../api/types";

export function ScoreBadge({ moduleId }: { moduleId: ModuleId }) {
  const stats = getModuleStats(moduleId);
  if (stats.attempts === 0) {
    return <span className="badge">Non commencé</span>;
  }
  return (
    <span className="badge">
      {accuracyPercent(stats)}% · {stats.attempts} essai{stats.attempts > 1 ? "s" : ""}
    </span>
  );
}
