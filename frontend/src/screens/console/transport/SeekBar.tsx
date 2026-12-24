import { useRef } from "react";
import { useTick } from "../../../hooks/useTick";
import { clock } from "../clock";
import { Wave } from "./Wave";

interface SeekBarProps {
  buffers: AudioBuffer[];
  duration: number;
  now: () => number;
  onSeek: (sec: number) => void;
}

function useSeekSlider({ now, onSeek }: SeekBarProps) {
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

  function commit() {
    if (dragged.current === null) return;
    onSeek(dragged.current);
    dragged.current = null;
  }

  return {
    range,
    shownTime: () => dragged.current ?? now(),
    inputProps: {
      onChange: (e: { target: HTMLInputElement }) => {
        dragged.current = Number(e.target.value);
      },
      onPointerUp: commit,
      onKeyUp: commit,
      onBlur: commit,
    },
  };
}

export function SeekBar(props: SeekBarProps) {
  const { range, shownTime, inputProps } = useSeekSlider(props);
  return (
    <div className="wave-box">
      <Wave buffers={props.buffers} duration={props.duration} now={shownTime} />
      <input ref={range} type="range" aria-label="Position dans le morceau" min={0} max={props.duration} step={0.1} defaultValue={0} {...inputProps} />
    </div>
  );
}
