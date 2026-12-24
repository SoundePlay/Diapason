import { useConsole } from "../context";

export function KeySelect({ value, none, onChange }: { value: number; none: string; onChange: (channel: number) => void }) {
  const { mix } = useConsole();
  return (
    <label className="knob-sel">
      <span className="knob-label">Piloté par</span>
      <select className="mx-route" value={value} onChange={(e) => onChange(Number(e.target.value))}>
        <option value={-1}>{none}</option>
        {mix.channels.map((c, i) => (
          <option key={i} value={i}>
            {c.name}
          </option>
        ))}
      </select>
    </label>
  );
}
