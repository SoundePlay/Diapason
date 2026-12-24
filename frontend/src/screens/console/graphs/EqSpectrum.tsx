import { useRef, useState } from "react";
import { useTick } from "../../../hooks/useTick";
import { clamp } from "../format";

const POINTS = 160;

function spectrumPath(analyser: AnalyserNode, bins: Float32Array<ArrayBuffer>) {
  analyser.getFloatFrequencyData(bins);
  const hzPerBin = analyser.context.sampleRate / analyser.fftSize;
  const bin = (x: number) => Math.min(bins.length - 1, Math.round((20 * Math.pow(1000, x)) / hzPerBin));
  const points = Array.from({ length: POINTS }, (_, i) => {
    let peak = -Infinity;
    for (let b = bin((i - 0.5) / (POINTS - 1)); b <= bin((i + 0.5) / (POINTS - 1)); b++) peak = Math.max(peak, bins[b]);
    return `L${((i / (POINTS - 1)) * 400).toFixed(1)} ${(120 - clamp((peak + 100) / 80, 0, 1) * 120).toFixed(1)}`;
  });
  return `M0 120 ${points.join(" ")} L400 120 Z`;
}

export function EqSpectrum({ analyser }: { analyser: AnalyserNode }) {
  const path = useRef<SVGPathElement>(null);
  const [bins] = useState(() => new Float32Array(analyser.frequencyBinCount));
  useTick(() => path.current?.setAttribute("d", spectrumPath(analyser, bins)));
  return (
    <svg viewBox="0 0 400 120" preserveAspectRatio="none" aria-hidden="true">
      <path ref={path} className="eq-rta" />
    </svg>
  );
}
