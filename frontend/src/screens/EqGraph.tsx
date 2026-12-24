import { useMemo, useRef, type PointerEvent } from "react";
import { DEFAULT_STRIP, stripResponseDb, type EqBandState, type StripState } from "../audio/ChannelStrip";
import { useFrame } from "./useTick";

const BAND_NAMES = ["LF", "LM", "HM", "HF"];
const FREQ_LINES: [number, string][] = [
  [20, "20 Hz"], [50, "50"], [100, "100"], [200, "200"], [500, "500"],
  [1000, "1 kHz"], [2000, "2k"], [5000, "5k"], [10000, "10k"], [20000, "20 kHz"],
];
const DB_LINES = [12, 6, 0, -6, -12];
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const fracX = (f: number) => Math.log(f / 20) / Math.log(1000);
const fracY = (d: number) => 0.5 - (clamp(d, -18, 18) / 18) * (56 / 120);
const signed = (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(1)} dB`;
const hertz = (v: number) => (v >= 1000 ? `${+(v / 1000).toFixed(1)} kHz` : `${Math.round(v)} Hz`);

function useBefore(curve: Float32Array, signature: string) {
  const memory = useRef({ signature, curve, before: curve, at: 0 });
  if (memory.current.signature !== signature) {
    const at = performance.now();
    const last = memory.current;
    memory.current = { signature, curve, before: at - last.at > 700 ? last.curve : last.before, at };
  }
  return memory.current.before;
}

function Rta({ analyser }: { analyser: AnalyserNode }) {
  useFrame();
  const bins = useRef(new Float32Array(analyser.frequencyBinCount));
  analyser.getFloatFrequencyData(bins.current);
  const hzPerBin = analyser.context.sampleRate / analyser.fftSize;
  const bin = (x: number) => Math.min(bins.current.length - 1, Math.round((20 * Math.pow(1000, x)) / hzPerBin));
  const pts = Array.from({ length: 160 }, (_, i) => {
    let d = -Infinity;
    for (let b = bin((i - 0.5) / 159); b <= bin((i + 0.5) / 159); b++) d = Math.max(d, bins.current[b]);
    return `L${((i / 159) * 400).toFixed(1)} ${(120 - clamp((d + 100) / 80, 0, 1) * 120).toFixed(1)}`;
  });
  return (
    <svg viewBox="0 0 400 120" preserveAspectRatio="none" aria-hidden="true">
      <path d={`M0 120 ${pts.join(" ")} L400 120 Z`} className="eq-rta" />
    </svg>
  );
}

export function EqGraph({
  state,
  focus,
  onFocus,
  onBand,
  onHpf,
  rta,
}: {
  state: StripState;
  focus: number | null;
  onFocus: (i: number) => void;
  onBand: (i: number, patch: Partial<EqBandState>) => void;
  onHpf: (freqHz: number) => void;
  rta: AnalyserNode | null;
}) {
  const freqs = useMemo(() => Float32Array.from({ length: 200 }, (_, i) => 20 * Math.pow(1000, i / 199)), []);
  const resp = stripResponseDb(state, freqs);
  const before = useBefore(resp, JSON.stringify([state.hpf, state.lpf, state.eq]));
  const wrap = useRef<HTMLDivElement>(null);
  const drag = useRef<number | "hpf" | null>(null);
  const path = (curve: Float32Array) =>
    Array.from(freqs, (f, i) => `${i ? "L" : "M"}${(fracX(f) * 400).toFixed(1)} ${(fracY(curve[i]) * 120).toFixed(1)}`).join(" ");

  function onMove(e: PointerEvent<HTMLDivElement>) {
    if (drag.current === null || !wrap.current) return;
    const r = wrap.current.getBoundingClientRect();
    const px = clamp((e.clientX - r.left) / r.width, 0, 1);
    const py = clamp((e.clientY - r.top) / r.height, 0, 1);
    const freqHz = Math.round(20 * Math.pow(1000, px));
    if (drag.current === "hpf") return onHpf(Math.min(freqHz, 1000));
    const gainDb = clamp(Math.round(((0.5 - py) / (56 / 120)) * 18 * 2) / 2, -18, 18);
    onBand(drag.current, { freqHz, gainDb });
  }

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
  const band = focus === null || !state.eq.on ? null : state.eq.bands[focus];
  const half = band && band.type === "peaking" ? Math.pow(2, Math.asinh(1 / (2 * band.q)) / Math.LN2) : null;

  return (
    <div className="eq-precise">
      <div className="eq-legend">
        <span className="eq-key eq-key--rta">Son de la piste, pendant la lecture</span>
        <span className="eq-key eq-key--before">Avant le dernier geste</span>
        <span className="eq-key eq-key--now">Courbe actuelle</span>
      </div>
      <div className="eq-graph" ref={wrap}>
        {rta && <Rta analyser={rta} />}
        <svg viewBox="0 0 400 120" preserveAspectRatio="none" role="img" aria-label="Courbe de réponse HPF + EQ">
          {band && half && (
            <rect x={clamp(fracX(band.freqHz / half), 0, 1) * 400} width={(clamp(fracX(band.freqHz * half), 0, 1) - clamp(fracX(band.freqHz / half), 0, 1)) * 400} y="0" height="120" className="eq-zone" />
          )}
          {FREQ_LINES.map(([f]) => (
            <line key={f} x1={fracX(f) * 400} x2={fracX(f) * 400} y1="0" y2="120" className="eq-grid" />
          ))}
          {DB_LINES.map((d) => (
            <line key={d} x1="0" x2="400" y1={fracY(d) * 120} y2={fracY(d) * 120} className={`eq-grid${d ? "" : " eq-grid--zero"}`} />
          ))}
          {band && <line x1={fracX(band.freqHz) * 400} x2={fracX(band.freqHz) * 400} y1={fracY(band.gainDb) * 120} y2="120" className="eq-guide" />}
          <path d={path(before)} className="eq-before" />
          <path d={path(resp)} className="eq-path" />
        </svg>
        {FREQ_LINES.map(([f, t]) => (
          <span key={f} className={`eq-tick${f === 20000 ? " eq-tick--last" : ""}`} style={{ left: `${fracX(f) * 100}%` }}>{t}</span>
        ))}
        {DB_LINES.map((d) => (
          <span key={d} className="eq-tick eq-tick--db" style={{ top: `${fracY(d) * 100}%` }}>{d > 0 ? `+${d}` : d}</span>
        ))}
        {state.eq.on &&
          state.eq.bands.map((b, i) =>
            i !== focus && b.gainDb ? (
              <span key={i} className="eq-value" style={{ left: `${clamp(fracX(b.freqHz), 0.07, 0.93) * 100}%`, top: `${fracY(b.gainDb) * 100}%` }}>
                {hertz(b.freqHz)} · {signed(b.gainDb)}
              </span>
            ) : null,
          )}
        {nodes.map((n) => (
          <div
            key={n.key}
            aria-hidden="true"
            title={n.label}
            className={`eq-node${n.key === "hpf" ? " eq-node--hpf" : ""}${n.on ? "" : " eq-node--off"}${n.key === focus ? " eq-node--focus" : ""}`}
            style={{ left: `${fracX(n.f) * 100}%`, top: `${fracY(n.d) * 100}%` }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = n.key;
              if (n.key !== "hpf") onFocus(n.key);
            }}
            onPointerMove={onMove}
            onPointerUp={() => (drag.current = null)}
            onDoubleClick={n.reset}
          >
            {n.key === "hpf" ? "H" : (n.key as number) + 1}
          </div>
        ))}
        {band && (
          <output
            className={`eq-readout${fracX(band.freqHz) > 0.6 ? " eq-readout--left" : ""}`}
            style={{ left: `${fracX(band.freqHz) * 100}%`, top: `${clamp(fracY(band.gainDb), 0.08, 0.86) * 100}%` }}
          >
            {hertz(band.freqHz)} · {signed(band.gainDb)} · {half ? `Q ${band.q.toFixed(1)}` : "shelf"}
          </output>
        )}
      </div>
    </div>
  );
}
