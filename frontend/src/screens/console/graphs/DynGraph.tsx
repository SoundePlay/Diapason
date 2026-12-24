import { useRef, useState, type PointerEvent, type RefObject } from "react";
import { compCurveDb } from "../../../audio/strip/compressor";
import { useTick } from "../../../hooks/useTick";
import { clamp } from "../format";
import { DYN_MIN, dynFrac } from "./dynScale";

const X = (d: number) => dynFrac(d) * 160;
const Y = (d: number) => (1 - dynFrac(d)) * 160;

type Handle = "thr" | "ratio";
type Level = { inDb: number; grDb: number } | null;

interface DynGraphProps {
  thresholdDb: number;
  ratio: number;
  makeupDb?: number;
  kneeDb?: number;
  onThreshold: (v: number) => void;
  onRatio?: (v: number) => void;
  read: () => Level;
  thresholdRange: [number, number];
}

function useDynDrag(wrap: RefObject<HTMLDivElement>, { thresholdDb, makeupDb = 0, onThreshold, onRatio, thresholdRange }: DynGraphProps) {
  const drag = useRef<Handle | null>(null);

  function ratioAt(y: number) {
    return clamp(Math.round((1 / (1 - clamp((y - makeupDb) / thresholdDb, 0, 0.95))) * 10) / 10, 1, 20);
  }

  function move(e: PointerEvent<HTMLDivElement>) {
    if (!drag.current || !wrap.current) return;
    const r = wrap.current.getBoundingClientRect();
    const x = DYN_MIN * (1 - clamp((e.clientX - r.left) / r.width, 0, 1));
    const y = DYN_MIN * clamp((e.clientY - r.top) / r.height, 0, 1);
    if (drag.current === "thr") onThreshold(clamp(Math.round(x * 2) / 2, ...thresholdRange));
    else if (onRatio && thresholdDb < 0) onRatio(ratioAt(y));
  }

  return (handle: Handle) => ({
    onPointerDown(e: PointerEvent<HTMLDivElement>) {
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = handle;
    },
    onPointerMove: move,
    onPointerUp() {
      drag.current = null;
    },
  });
}

function TransferGrid() {
  return (
    <>
      {[-48, -36, -24, -12].map((d) => (
        <g key={d} className="eq-grid eq-grid--minor">
          <line x1={X(d)} x2={X(d)} y1="0" y2="160" />
          <line x1="0" x2="160" y1={Y(d)} y2={Y(d)} />
        </g>
      ))}
      <line x1="0" y1="160" x2="160" y2="0" className="eq-grid" />
    </>
  );
}

function LiveDot({ read, makeupDb }: { read: () => Level; makeupDb: number }) {
  const [level, setLevel] = useState(read);
  useTick(() => setLevel(read()));
  if (!level || level.inDb <= DYN_MIN) return null;
  return <circle cx={X(level.inDb)} cy={Y(level.inDb + level.grDb + makeupDb)} r="4" className="dyn-dot" />;
}

function DynNode({ label, text, x, y, handlers }: { label: string; text: string; x: number; y: number; handlers: object }) {
  return (
    <div title={label} aria-hidden="true" className="eq-node" style={{ left: `${dynFrac(x) * 100}%`, top: `${(1 - dynFrac(y)) * 100}%` }} {...handlers}>
      {text}
    </div>
  );
}

export function DynGraph(props: DynGraphProps) {
  const { thresholdDb, ratio, makeupDb = 0, kneeDb = 0, onRatio, read } = props;
  const wrap = useRef<HTMLDivElement>(null);
  const handlers = useDynDrag(wrap, props);
  const out = (x: number) => x + compCurveDb(x, thresholdDb, ratio, kneeDb) + makeupDb;
  const curve = Array.from({ length: 61 }, (_, i) => `${i ? "L" : "M"}${X(DYN_MIN + i)} ${Y(out(DYN_MIN + i))}`).join(" ");

  return (
    <div className="dyn-graph" ref={wrap}>
      <svg viewBox="0 0 160 160" preserveAspectRatio="none" role="img" aria-label="Courbe de transfert entrée/sortie">
        <TransferGrid />
        <path d={curve} className="eq-path" />
        <LiveDot read={read} makeupDb={makeupDb} />
      </svg>
      <span className="eq-tick">entrée →</span>
      <span className="eq-tick eq-tick--db" style={{ top: "12%" }}>sortie</span>
      <DynNode label="Seuil" text="T" x={thresholdDb} y={out(thresholdDb)} handlers={handlers("thr")} />
      {onRatio && <DynNode label="Ratio" text="R" x={0} y={out(0)} handlers={handlers("ratio")} />}
    </div>
  );
}
