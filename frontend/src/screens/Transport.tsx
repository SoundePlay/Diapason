import { useMemo, useRef, type ReactNode } from "react";
import { Pause, Play, SkipBack } from "lucide-react";
import { clock, parseClock } from "./consoleModules";
import { useTick, useVisibleTick } from "./useTick";

const BINS = 300;
const cache = new WeakMap<AudioBuffer, number[]>();

function peaks(buffer: AudioBuffer) {
  let found = cache.get(buffer);
  if (!found) {
    const data = buffer.getChannelData(0);
    const size = Math.floor(data.length / BINS);
    const stride = Math.max(1, Math.floor(size / 200));
    found = Array.from({ length: BINS }, (_, b) => {
      let max = 0;
      for (let i = b * size; i < (b + 1) * size; i += stride) max = Math.max(max, Math.abs(data[i]));
      return max;
    });
    cache.set(buffer, found);
  }
  return found;
}

function wavePath(buffers: AudioBuffer[]) {
  if (!buffers.length) return `M0 16H${BINS}`;
  const all = buffers.map(peaks);
  const mixed = all[0].map((_, b) => all.reduce((max, p) => Math.max(max, p[b]), 0));
  const top = Math.max(...mixed) || 1;
  return mixed.map((v, b) => `M${b + 0.5} ${16 - Math.max(0.6, (v / top) * 15)}V${16 + Math.max(0.6, (v / top) * 15)}`).join("");
}

function Wave({ buffers, duration, now }: { buffers: AudioBuffer[]; duration: number; now: () => number }) {
  const d = useMemo(() => wavePath(buffers), [buffers.length, buffers[0]]);
  const shade = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const shown = useRef(-1);
  useVisibleTick(shade, () => {
    const pct = Math.round((now() / duration) * 1000) / 10;
    if (pct === shown.current || !shade.current || !head.current) return;
    shown.current = pct;
    shade.current.style.transform = `scaleX(${1 - pct / 100})`;
    head.current.style.transform = `translateX(${pct}%)`;
  });
  return (
    <>
      <svg viewBox={`0 0 ${BINS} 32`} preserveAspectRatio="none" aria-hidden="true">
        <path d={d} />
      </svg>
      <div className="wave-shade" ref={shade} />
      <div className="wave-head" ref={head} />
    </>
  );
}

function TimeField({ label, now, onGo }: { label: string; now: () => number; onGo: (sec: number) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const typed = useRef(false);
  useTick(() => {
    const el = input.current;
    if (!el || el === document.activeElement) return;
    const value = clock(now());
    if (el.value !== value) el.value = value;
  });
  return (
    <input
      ref={input}
      className="time-field"
      aria-label={label}
      title="minutes:secondes, puis Entrée"
      onFocus={(e) => e.target.select()}
      onChange={() => (typed.current = true)}
      onKeyDown={(e) => {
        if (e.key === "Escape") typed.current = false;
        if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur();
      }}
      onBlur={(e) => {
        const to = typed.current ? parseClock(e.target.value) : null;
        typed.current = false;
        if (to !== null) onGo(to);
      }}
    />
  );
}

export function Transport({
  buffers,
  duration,
  now,
  onSeek,
  playing,
  loading,
  onToggle,
  children,
}: {
  buffers: AudioBuffer[];
  duration: number;
  now: () => number;
  onSeek: (sec: number) => void;
  playing: boolean;
  loading: boolean;
  onToggle: () => void;
  children?: ReactNode;
}) {
  const range = useRef<HTMLInputElement>(null);
  const dragged = useRef<number | null>(null);
  useTick(() => {
    const el = range.current;
    if (!el || dragged.current !== null) return;
    const at = Math.round(now() * 10) / 10;
    if (Number(el.value) === at) return;
    el.value = String(at);
    el.setAttribute("aria-valuetext", clock(at));
  });
  const commit = () => {
    if (dragged.current === null) return;
    onSeek(dragged.current);
    dragged.current = null;
  };
  return (
    <div className="transport" role="group" aria-label="Position de lecture">
      <button type="button" className="play-btn" disabled={loading} aria-label={playing ? "Pause" : "Lecture multipiste"} onClick={onToggle}>
        {playing ? <Pause className="icon" size={20} /> : <Play className="icon" size={20} />}
      </button>
      <button type="button" className="cs-in" aria-label="Revenir au début" onClick={() => onSeek(0)}>
        <SkipBack className="icon" size={14} />
      </button>
      <button type="button" className="cs-in" aria-label="Reculer de 10 secondes" onClick={() => onSeek(now() - 10)}>
        −10 s
      </button>
      <button type="button" className="cs-in" aria-label="Avancer de 10 secondes" onClick={() => onSeek(now() + 10)}>
        +10 s
      </button>
      <div className="wave-box">
        <Wave buffers={buffers} duration={duration} now={() => dragged.current ?? now()} />
        <input
          ref={range}
          type="range"
          aria-label="Position dans le morceau"
          min={0}
          max={duration}
          step={0.1}
          defaultValue={0}
          onChange={(e) => (dragged.current = Number(e.target.value))}
          onPointerUp={commit}
          onKeyUp={commit}
          onBlur={commit}
        />
      </div>
      <span className="transport-time">{clock(duration)}</span>
      <label className="transport-goto">
        Toutes : aller à
        <TimeField label="Aller à, toutes les pistes" now={now} onGo={onSeek} />
      </label>
      {children}
    </div>
  );
}

export function TrackLanes({
  names,
  buffers,
  duration,
  shifts,
  now,
  onSeek,
  onSync,
}: {
  names: string[];
  buffers: AudioBuffer[] | null;
  duration: number;
  shifts: number[];
  now: (i: number) => number;
  onSeek: (i: number, sec: number) => void;
  onSync: (i: number) => void;
}) {
  return (
    <section className="cs-section lanes" aria-label="Lecture piste par piste">
      <header className="cs-head">
        <h2>Lecture piste par piste</h2>
      </header>
      {names.map((name, i) => (
        <div key={i} className={`lane${shifts[i] ? " lane--shifted" : ""}`}>
          <span className="lane-name">
            {name}
            {shifts[i] ? " (décalée)" : ""}
          </span>
          <div
            className="wave-box"
            aria-hidden="true"
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              onSeek(i, ((e.clientX - r.left) / r.width) * duration);
            }}
          >
            <Wave buffers={buffers ? [buffers[i]] : []} duration={duration} now={() => now(i)} />
          </div>
          <TimeField label={`Aller à, piste ${name}`} now={() => now(i)} onGo={(sec) => onSeek(i, sec)} />
          {shifts[i] ? (
            <button type="button" className="cs-in active lane-sync" aria-label={`Recaler ${name}`} onClick={() => onSync(i)}>
              Recaler
            </button>
          ) : (
            <span className="lane-sync" />
          )}
        </div>
      ))}
      <p className="lanes-help">Un clic sur une onde, ou une durée tapée à droite, déplace cette piste seule. La barre du haut remet toutes les pistes au même instant.</p>
    </section>
  );
}
