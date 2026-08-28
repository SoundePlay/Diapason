import { accuracyPercent, getModuleStats } from "../state/sessionScore";
import type { ModuleId } from "../api/types";

/** Small session-score readout for a module, backed by localStorage —
 * no account, no server round-trip. */
export function ScoreBadge({ moduleId }: { moduleId: ModuleId }) {
  const stats = getModuleStats(moduleId);
  if (stats.attempts === 0) {
    return <span className="score-badge score-badge--empty">Pas encore d'essai</span>;
  }
  return (
    <span className="score-badge">
      {accuracyPercent(stats)}% · {stats.attempts} essai{stats.attempts > 1 ? "s" : ""}
    </span>
  );
}
