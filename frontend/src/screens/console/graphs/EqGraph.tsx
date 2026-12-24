import { useRef } from "react";
import { stripResponseDb } from "../../../audio/strip/response";
import type { StripState } from "../../../audio/strip/state";
import { EqReadout, EqTicks, EqValues } from "./EqLabels";
import { EqNodes, type EqHandlers } from "./EqNodes";
import { EqPlot } from "./EqPlot";
import { FREQS } from "./eqScale";
import { EqSpectrum } from "./EqSpectrum";
import { useBefore } from "./useBefore";

const halfWidthRatio = (q: number) => Math.pow(2, Math.asinh(1 / (2 * q)) / Math.LN2);

function EqLegend() {
  return (
    <div className="eq-legend">
      <span className="eq-key eq-key--rta">Son de la piste, pendant la lecture</span>
      <span className="eq-key eq-key--before">Avant le dernier geste</span>
      <span className="eq-key eq-key--now">Courbe actuelle</span>
    </div>
  );
}

interface EqGraphProps extends EqHandlers {
  state: StripState;
  focus: number | null;
  rta: AnalyserNode | null;
}

export function EqGraph({ rta, ...props }: EqGraphProps) {
  const { state, focus } = props;
  const curve = stripResponseDb(state, FREQS);
  const before = useBefore(curve, JSON.stringify([state.hpf, state.lpf, state.eq]));
  const wrap = useRef<HTMLDivElement>(null);
  const band = focus === null || !state.eq.on ? null : state.eq.bands[focus];
  const half = band && band.type === "peaking" ? halfWidthRatio(band.q) : null;

  return (
    <div className="eq-precise">
      <EqLegend />
      <div className="eq-graph" ref={wrap}>
        {rta && <EqSpectrum analyser={rta} />}
        <EqPlot band={band} half={half} before={before} curve={curve} />
        <EqTicks />
        {state.eq.on && <EqValues bands={state.eq.bands} focus={focus} />}
        <EqNodes {...props} wrap={wrap} />
        {band && <EqReadout band={band} hasQ={half !== null} />}
      </div>
    </div>
  );
}
