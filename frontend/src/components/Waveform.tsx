export function Waveform({ heights, live = false }: { heights: number[]; live?: boolean }) {
  return (
    <div className="wave">
      {heights.map((height, i) => (
        <div key={i} className={`bar${live ? " bar--live" : ""}`} style={{ height: `${height}%` }} />
      ))}
    </div>
  );
}
