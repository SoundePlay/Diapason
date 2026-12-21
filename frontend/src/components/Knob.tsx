import { useRef, type KeyboardEvent, type PointerEvent } from "react";

interface KnobProps {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  format: (value: number) => string;
  /** Log taper (frequencies, times). */
  log?: boolean;
  /** Arc grows from the centre (gain ±, pan). */
  bipolar?: boolean;
  step?: number;
  defaultValue?: number;
  disabled?: boolean;
}

const SWEEP = 270; // degrees of travel, like a real pot
const R = 17;

function polar(deg: number): [number, number] {
  const a = ((deg - 90) * Math.PI) / 180;
  return [24 + R * Math.cos(a), 24 + R * Math.sin(a)];
}

function arc(from: number, to: number) {
  if (to < from) [from, to] = [to, from];
  const [x1, y1] = polar(from);
  const [x2, y2] = polar(to);
  return `M${x1} ${y1} A${R} ${R} 0 ${to - from > 180 ? 1 : 0} 1 ${x2} ${y2}`;
}

/** Rotary pot: drag up/down (Shift = fine), arrow keys, double-click resets. */
export function Knob({ label, value, min, max, onChange, format, log, bipolar, step, defaultValue, disabled }: KnobProps) {
  const drag = useRef<{ y: number; pos: number } | null>(null);
  const toPos = (v: number) => (log ? Math.log(v / min) / Math.log(max / min) : (v - min) / (max - min));
  const fromPos = (p: number) => {
    p = Math.min(1, Math.max(0, p));
    const v = log ? min * Math.pow(max / min, p) : min + p * (max - min);
    return step ? Math.min(max, Math.max(min, Math.round(v / step) * step)) : v;
  };
  const pos = toPos(value);
  const start = -SWEEP / 2;
  const angle = start + pos * SWEEP;

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (disabled) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { y: e.clientY, pos };
  }
  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (!drag.current) return;
    onChange(fromPos(drag.current.pos + (drag.current.y - e.clientY) / (e.shiftKey ? 600 : 150)));
  }
  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const delta = ({ ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 } as Record<string, number>)[e.key];
    if (disabled || delta === undefined) return;
    e.preventDefault();
    let next = fromPos(pos + delta / 100);
    if (next === value && step) next = Math.min(max, Math.max(min, value + Math.sign(delta) * step));
    onChange(next);
  }

  return (
    <div className={`knob${disabled ? " knob--off" : ""}`}>
      <div
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={format(value)}
        aria-disabled={disabled}
        className="knob-dial"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={() => (drag.current = null)}
        onKeyDown={onKeyDown}
        onDoubleClick={() => defaultValue !== undefined && !disabled && onChange(defaultValue)}
      >
        <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true">
          <path d={arc(start, start + SWEEP)} className="knob-track" />
          {pos > 0.001 && !bipolar && <path d={arc(start, angle)} className="knob-value" />}
          {bipolar && Math.abs(angle) > 0.5 && <path d={arc(0, angle)} className="knob-value" />}
          <circle cx="24" cy="24" r="11" className="knob-cap" />
          <line x1="24" y1="24" x2={polar(angle)[0] * 0.55 + 24 * 0.45} y2={polar(angle)[1] * 0.55 + 24 * 0.45} className="knob-pointer" />
        </svg>
      </div>
      <span className="knob-label">{label}</span>
      <span className="knob-value-text">{format(value)}</span>
    </div>
  );
}
