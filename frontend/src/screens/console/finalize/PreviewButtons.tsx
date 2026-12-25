import { useEffect, useState } from "react";
import { Preview, type Side, type Sound } from "./Preview";

const SIDES: [Side, string][] = [
  ["before", "Écouter avant"],
  ["after", "Écouter après"],
];

export function PreviewButtons(sound: Sound) {
  const [side, setSide] = useState<Side | null>(null);
  const [preview] = useState(() => new Preview(setSide));
  const { before, after } = sound;
  useEffect(() => () => preview.close(), [preview]);
  useEffect(() => preview.swap({ before, after }), [preview, before, after]);
  return (
    <div className="share-actions" role="group" aria-label="Comparer">
      {SIDES.map(([key, label]) => (
        <button key={key} type="button" className={`cs-in${side === key ? " active" : ""}`} aria-pressed={side === key} onClick={() => (side === key ? preview.stop() : preview.play(key))}>
          {label}
        </button>
      ))}
    </div>
  );
}
