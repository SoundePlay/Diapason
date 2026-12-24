import { useRef } from "react";
import { useVisibleTick } from "../../../hooks/useTick";

export function LevelMeter({ label, read }: { label: string; read: () => number }) {
  const root = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLDivElement>(null);
  const clip = useRef<HTMLDivElement>(null);
  const held = useRef(-60);
  const shown = useRef(-1);
  useVisibleTick(root, () => {
    if (!fill.current || !clip.current) return;
    held.current = Math.max(read(), held.current - 0.8, -60);
    const level = Math.round(Math.min(100, ((held.current + 60) / 60) * 100));
    if (level === shown.current) return;
    shown.current = level;
    fill.current.style.setProperty("--off", `${100 - level}%`);
    clip.current.hidden = held.current < -0.1;
  });
  return (
    <div className="lvl" ref={root} onPointerEnter={(e) => (e.currentTarget.title = `${label} : ${held.current.toFixed(1)} dBFS`)}>
      <div className="lvl-bar">
        <div className="lvl-fill" ref={fill} />
        <div className="lvl-clip" ref={clip} hidden />
      </div>
      <span className="knob-label">{label}</span>
    </div>
  );
}
