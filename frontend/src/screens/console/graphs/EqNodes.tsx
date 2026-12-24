import { useRef, type PointerEvent, type RefObject } from "react";
import { DEFAULT_STRIP, type EqBandState, type StripState } from "../../../audio/strip/state";
import { clamp } from "../format";
import { fracX, fracY, freqAt, gainAt } from "./eqScale";

const BAND_NAMES = ["LF", "LM", "HM", "HF"];

type NodeKey = number | "hpf";

export interface EqHandlers {
  onFocus: (band: number) => void;
  onBand: (band: number, patch: Partial<EqBandState>) => void;
  onHpf: (freqHz: number) => void;
}

interface EqNodesProps extends EqHandlers {
  state: StripState;
  focus: number | null;
  wrap: RefObject<HTMLDivElement>;
}

function useEqDrag({ wrap, onFocus, onBand, onHpf }: EqNodesProps) {
  const drag = useRef<NodeKey | null>(null);

  function move(e: PointerEvent<HTMLDivElement>) {
    if (drag.current === null || !wrap.current) return;
    const r = wrap.current.getBoundingClientRect();
    const freqHz = freqAt(clamp((e.clientX - r.left) / r.width, 0, 1));
    if (drag.current === "hpf") return onHpf(Math.min(freqHz, 1000));
    onBand(drag.current, { freqHz, gainDb: gainAt(clamp((e.clientY - r.top) / r.height, 0, 1)) });
  }

  return (key: NodeKey) => ({
    onPointerDown(e: PointerEvent<HTMLDivElement>) {
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = key;
      if (key !== "hpf") onFocus(key);
    },
    onPointerMove: move,
    onPointerUp() {
      drag.current = null;
    },
  });
}

export function EqNodes(props: EqNodesProps) {
  const { state, focus, onBand, onHpf } = props;
  const handlers = useEqDrag(props);
  const nodes = [
    { key: "hpf" as const, label: "HPF", f: state.hpf.freqHz, d: -3, on: state.hpf.on, reset: () => onHpf(80) },
    ...state.eq.bands.map((b, i) => ({
      key: i,
      label: BAND_NAMES[i],
      f: b.freqHz,
      d: b.gainDb,
      on: state.eq.on,
      reset: () => onBand(i, { gainDb: 0, freqHz: DEFAULT_STRIP.eq.bands[i].freqHz }),
    })),
  ];

  return nodes.map((n) => (
    <div
      key={n.key}
      aria-hidden="true"
      title={n.label}
      className={`eq-node${n.key === "hpf" ? " eq-node--hpf" : ""}${n.on ? "" : " eq-node--off"}${n.key === focus ? " eq-node--focus" : ""}`}
      style={{ left: `${fracX(n.f) * 100}%`, top: `${fracY(n.d) * 100}%` }}
      {...handlers(n.key)}
      onDoubleClick={n.reset}
    >
      {n.key === "hpf" ? "H" : n.key + 1}
    </div>
  ));
}
