import { Fragment } from "react";
import { getLevelInfo, getOverallStats, getStreakDays } from "../../state/sessionScore";

export function StatStrip() {
  const { totalAttempts, averageScorePercent } = getOverallStats();
  const { level, attemptsToNext } = getLevelInfo();
  const stats = [
    { value: `${averageScorePercent}%`, label: "Score moyen" },
    { value: `${totalAttempts}`, label: "Exercices" },
    { value: `${getStreakDays()}`, label: "Jours de série" },
    { value: `Niveau ${level}`, label: `${attemptsToNext} exercices avant niv. ${level + 1}` },
  ];

  return (
    <div className="stat-strip">
      {stats.map(({ value, label }, i) => (
        <Fragment key={i}>
          {i > 0 && <div className="stat-div" />}
          <div className="stat">
            <div className="stat-value">{value}</div>
            <div className="stat-label">{label}</div>
          </div>
        </Fragment>
      ))}
    </div>
  );
}
