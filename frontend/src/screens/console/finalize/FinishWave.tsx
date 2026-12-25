import { useMemo } from "react";
import { BINS, samplesPath } from "../transport/waveform";

interface FinishWaveProps {
  samples: Float32Array;
  duration: number;
  start: number;
  end: number;
  fadeIn: number;
  fadeOut: number;
}

export function FinishWave({ samples, duration, start, end, fadeIn, fadeOut }: FinishWaveProps) {
  const d = useMemo(() => samplesPath(samples), [samples]);
  const x = (sec: number) => (sec / duration) * BINS;
  const envelope = [
    [start, 32],
    [start + fadeIn, 2],
    [end - fadeOut, 2],
    [end, 32],
  ]
    .map(([sec, y]) => `${x(sec)},${y}`)
    .join(" ");
  return (
    <svg className="finish-wave" viewBox={`0 0 ${BINS} 32`} preserveAspectRatio="none" aria-hidden="true">
      <path d={d} />
      <rect className="finish-cut" x={0} y={0} width={x(start)} height={32} />
      <rect className="finish-cut" x={x(end)} y={0} width={BINS - x(end)} height={32} />
      <polyline className="finish-envelope" points={envelope} />
    </svg>
  );
}
