import { useState } from "react";
import { SkipBack } from "lucide-react";
import { useTick } from "./useTick";

const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;

export function Transport({ duration, now, onSeek }: { duration: number; now: () => number; onSeek: (sec: number) => void }) {
  const [drag, setDrag] = useState<number | null>(null);
  const [at, setAt] = useState(0);
  useTick(() => setAt(Math.round(now() * 10) / 10));
  const shown = drag ?? at;
  const commit = () => {
    if (drag === null) return;
    onSeek(drag);
    setDrag(null);
  };
  return (
    <div className="transport" role="group" aria-label="Position de lecture">
      <button type="button" className="cs-in" aria-label="Revenir au début" onClick={() => onSeek(0)}>
        <SkipBack className="icon" size={14} />
      </button>
      <button type="button" className="cs-in" aria-label="Reculer de 10 secondes" onClick={() => onSeek(now() - 10)}>
        −10 s
      </button>
      <button type="button" className="cs-in" aria-label="Avancer de 10 secondes" onClick={() => onSeek(now() + 10)}>
        +10 s
      </button>
      <span className="transport-time">{clock(shown)}</span>
      <input
        type="range"
        aria-label="Position dans le morceau"
        aria-valuetext={clock(shown)}
        min={0}
        max={duration}
        step={0.1}
        value={shown}
        onChange={(e) => setDrag(Number(e.target.value))}
        onPointerUp={commit}
        onKeyUp={commit}
        onBlur={commit}
      />
      <span className="transport-time">{clock(duration)}</span>
    </div>
  );
}
