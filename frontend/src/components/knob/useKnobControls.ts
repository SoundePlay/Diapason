import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { fromPosition, nudge, toPosition, type KnobScale } from "./scale";

const KEY_STEPS: Record<string, number> = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 };

interface Controls extends KnobScale {
  value: number;
  disabled?: boolean;
  defaultValue?: number;
  onChange: (value: number) => void;
}

export function useKnobControls({ value, disabled, defaultValue, onChange, ...scale }: Controls) {
  const drag = useRef<{ y: number; pos: number } | null>(null);

  return {
    onPointerDown(e: PointerEvent<HTMLDivElement>) {
      if (disabled) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { y: e.clientY, pos: toPosition(value, scale) };
    },
    onPointerMove(e: PointerEvent<HTMLDivElement>) {
      if (!drag.current) return;
      onChange(fromPosition(drag.current.pos + (drag.current.y - e.clientY) / (e.shiftKey ? 600 : 150), scale));
    },
    onPointerUp() {
      drag.current = null;
    },
    onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
      const delta = KEY_STEPS[e.key];
      if (disabled || delta === undefined) return;
      e.preventDefault();
      onChange(nudge(value, delta, scale));
    },
    onDoubleClick() {
      if (defaultValue !== undefined && !disabled) onChange(defaultValue);
    },
  };
}
