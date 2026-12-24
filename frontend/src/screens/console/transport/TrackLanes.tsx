import { useMemo, type MouseEvent } from "react";
import { TimeField } from "./TimeField";
import { Wave } from "./Wave";

interface LaneProps {
  name: string;
  buffer: AudioBuffer | undefined;
  duration: number;
  shifted: boolean;
  now: () => number;
  onSeek: (sec: number) => void;
  onSync: () => void;
}

function SyncButton({ name, shifted, onSync }: Pick<LaneProps, "name" | "shifted" | "onSync">) {
  if (!shifted) return <span className="lane-sync" />;
  return (
    <button type="button" className="cs-in active lane-sync" aria-label={`Recaler ${name}`} onClick={onSync}>
      Recaler
    </button>
  );
}

function Lane({ name, buffer, duration, shifted, now, onSeek, onSync }: LaneProps) {
  const buffers = useMemo(() => (buffer ? [buffer] : []), [buffer]);

  function seekAtClick(e: MouseEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    onSeek(((e.clientX - r.left) / r.width) * duration);
  }

  return (
    <div className={`lane${shifted ? " lane--shifted" : ""}`}>
      <span className="lane-name">
        {name}
        {shifted ? " (décalée)" : ""}
      </span>
      <div className="wave-box" aria-hidden="true" onClick={seekAtClick}>
        <Wave buffers={buffers} duration={duration} now={now} />
      </div>
      <TimeField label={`Aller à, piste ${name}`} now={now} onGo={onSeek} />
      <SyncButton name={name} shifted={shifted} onSync={onSync} />
    </div>
  );
}

interface TrackLanesProps {
  names: string[];
  buffers: AudioBuffer[] | null;
  duration: number;
  shifts: number[];
  now: (i: number) => number;
  onSeek: (i: number, sec: number) => void;
  onSync: (i: number) => void;
}

export function TrackLanes({ names, buffers, duration, shifts, now, onSeek, onSync }: TrackLanesProps) {
  return (
    <section className="cs-section lanes" aria-label="Lecture piste par piste">
      <header className="cs-head">
        <h2>Lecture piste par piste</h2>
      </header>
      {names.map((name, i) => (
        <Lane
          key={i}
          name={name}
          buffer={buffers?.[i]}
          duration={duration}
          shifted={!!shifts[i]}
          now={() => now(i)}
          onSeek={(sec) => onSeek(i, sec)}
          onSync={() => onSync(i)}
        />
      ))}
      <p className="lanes-help">Un clic sur une onde, ou une durée tapée à droite, déplace cette piste seule. La barre du haut remet toutes les pistes au même instant.</p>
    </section>
  );
}
