import { useState } from "react";
import { useTick } from "../../../hooks/useTick";
import { clamp } from "../format";
import { dynFrac } from "./dynScale";

const HIST = 120;

export interface HistoryPoint {
  inDb: number;
  grDb: number;
  outDb: number;
}

const Y = (d: number) => (1 - dynFrac(d)) * 100;
const X = (i: number, count: number) => ((i + HIST - count) / (HIST - 1)) * 400;

const line = (points: HistoryPoint[], y: (p: HistoryPoint) => number) =>
  points.map((p, i) => `${i ? "L" : "M"}${X(i, points.length).toFixed(1)} ${y(p).toFixed(1)}`).join(" ");

const area = (points: HistoryPoint[], base: number, y: (p: HistoryPoint) => number) =>
  `M${X(0, points.length).toFixed(1)} ${base} ${line(points, y).replace(/^M/, "L")} L400 ${base} Z`;

function useHistory(read: () => HistoryPoint | null) {
  const [points, setPoints] = useState<HistoryPoint[]>([]);
  useTick(() => {
    const point = read();
    if (point) setPoints((previous) => [...previous, point].slice(-HIST));
  });
  return points;
}

function Curves({ points }: { points: HistoryPoint[] }) {
  return (
    <>
      <path d={area(points, 100, (p) => Y(p.inDb))} className="eq-rta" />
      <path d={area(points, 0, (p) => clamp(-p.grDb / 24, 0, 1) * 100)} className="gr-hist-gr" />
      <path d={line(points, (p) => Y(p.outDb))} className="eq-path" />
    </>
  );
}

export function GrHistory({ read, thresholdDb }: { read: () => HistoryPoint | null; thresholdDb: number }) {
  const points = useHistory(read);
  return (
    <div className="gr-history">
      <svg viewBox="0 0 400 100" preserveAspectRatio="none" role="img" aria-label="Historique des niveaux et de la réduction de gain">
        {points.length > 1 && <Curves points={points} />}
        <line x1="0" x2="400" y1={Y(thresholdDb)} y2={Y(thresholdDb)} className="gr-hist-thr" />
      </svg>
      <span className="eq-tick">entrée (gris) · sortie (trait) · réduction (du haut) · seuil (pointillés)</span>
    </div>
  );
}
