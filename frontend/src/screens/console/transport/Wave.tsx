import { useMemo, useRef } from "react";
import { useVisibleTick } from "../../../hooks/useTick";
import { BINS, wavePath } from "./waveform";

export function Wave({ buffers, duration, now }: { buffers: AudioBuffer[]; duration: number; now: () => number }) {
  const d = useMemo(() => wavePath(buffers), [buffers]);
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
