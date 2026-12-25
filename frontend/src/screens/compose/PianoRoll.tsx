import { STEPS_PER_BEAT, type ScoreNote } from "../../audio/hum/rhythm";

const BAR = STEPS_PER_BEAT * 4;

export function PianoRoll({ score }: { score: ScoreNote[] }) {
  if (!score.length) return null;
  const from = Math.floor(score[0].step / BAR) * BAR;
  const last = score[score.length - 1];
  const to = Math.ceil((last.step + last.steps) / BAR) * BAR;
  const low = Math.min(...score.map((n) => n.midi)) - 1;
  const high = Math.max(...score.map((n) => n.midi)) + 1;
  const width = to - from;
  const height = high - low + 1;
  const beats = Array.from({ length: width / STEPS_PER_BEAT + 1 }, (_, k) => k * STEPS_PER_BEAT);
  return (
    <svg className="piano-roll" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img" aria-label={`${score.length} notes sur ${width / BAR} mesures`}>
      {beats.map((x) => (
        <line key={x} x1={x} x2={x} y1={0} y2={height} className={x % BAR === 0 ? "bar" : "beat"} />
      ))}
      {score.map((n) => (
        <rect key={n.step} x={n.step - from + 0.1} y={high - n.midi + 0.1} width={Math.max(0.3, n.steps - 0.2)} height={0.8} rx={0.3} />
      ))}
    </svg>
  );
}
