import type { ReactNode } from "react";
import { Pause, Play, SkipBack } from "lucide-react";
import { clock } from "../clock";
import { SeekBar } from "./SeekBar";
import { TimeField } from "./TimeField";

interface TransportProps {
  buffers: AudioBuffer[];
  duration: number;
  now: () => number;
  onSeek: (sec: number) => void;
  playing: boolean;
  loading: boolean;
  onToggle: () => void;
  children?: ReactNode;
}

function SkipButtons({ now, onSeek }: Pick<TransportProps, "now" | "onSeek">) {
  return (
    <>
      <button type="button" className="cs-in" aria-label="Revenir au début" onClick={() => onSeek(0)}>
        <SkipBack className="icon" size={14} />
      </button>
      <button type="button" className="cs-in" aria-label="Reculer de 10 secondes" onClick={() => onSeek(now() - 10)}>
        −10 s
      </button>
      <button type="button" className="cs-in" aria-label="Avancer de 10 secondes" onClick={() => onSeek(now() + 10)}>
        +10 s
      </button>
    </>
  );
}

export function Transport({ buffers, duration, now, onSeek, playing, loading, onToggle, children }: TransportProps) {
  return (
    <div className="transport" role="group" aria-label="Position de lecture">
      <button type="button" className="play-btn" disabled={loading} aria-label={playing ? "Pause" : "Lecture multipiste"} onClick={onToggle}>
        {playing ? <Pause className="icon" size={20} /> : <Play className="icon" size={20} />}
      </button>
      <SkipButtons now={now} onSeek={onSeek} />
      <SeekBar buffers={buffers} duration={duration} now={now} onSeek={onSeek} />
      <span className="transport-time">{clock(duration)}</span>
      <label className="transport-goto">
        Toutes : aller à
        <TimeField label="Aller à, toutes les pistes" now={now} onGo={onSeek} />
      </label>
      {children}
    </div>
  );
}
