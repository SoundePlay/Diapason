import { useRef } from "react";
import { useTick } from "../../../hooks/useTick";

export function GrMeter({ read }: { read: () => number }) {
  const fill = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLSpanElement>(null);
  useTick(() => {
    if (!fill.current || !text.current) return;
    const gr = Math.min(0, read());
    const shown = `${gr.toFixed(1)} dB`;
    if (shown === text.current.textContent) return;
    text.current.textContent = shown;
    fill.current.style.transform = `scaleX(${Math.min(1, -gr / 24)})`;
  });
  return (
    <div className="gr">
      <span className="knob-label">GR</span>
      <div className="gr-bar">
        <div className="gr-fill" ref={fill} />
      </div>
      <span className="knob-value-text" ref={text} />
    </div>
  );
}
