import { useRef, type KeyboardEvent } from "react";
import { useTick } from "../../../hooks/useTick";
import { clock, parseClock } from "../clock";

export function TimeField({ label, now, onGo }: { label: string; now: () => number; onGo: (sec: number) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const typed = useRef(false);
  useTick(() => {
    const el = input.current;
    if (!el || el === document.activeElement) return;
    const value = clock(now());
    if (el.value !== value) el.value = value;
  });

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") typed.current = false;
    if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur();
  }

  function commit(text: string) {
    const to = typed.current ? parseClock(text) : null;
    typed.current = false;
    if (to !== null) onGo(to);
  }

  return (
    <input
      ref={input}
      className="time-field"
      aria-label={label}
      title="minutes:secondes, puis Entrée"
      onFocus={(e) => e.target.select()}
      onChange={() => (typed.current = true)}
      onKeyDown={onKeyDown}
      onBlur={(e) => commit(e.target.value)}
    />
  );
}
