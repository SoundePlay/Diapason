import { useEffect, useState } from "react";
import { Preview, type Sound } from "../audio/Preview";

interface PreviewButtonsProps<S extends string> {
  sides: [S, string][];
  sound: Sound<S>;
  label: string;
  looping?: S;
}

export function PreviewButtons<S extends string>({ sides, sound, label, looping }: PreviewButtonsProps<S>) {
  const [side, setSide] = useState<S | null>(null);
  const [preview] = useState(() => new Preview<S>(setSide, looping));
  useEffect(() => () => preview.close(), [preview]);
  useEffect(() => preview.swap(sound), [preview, sound]);
  return (
    <div className="share-actions" role="group" aria-label={label}>
      {sides.map(([key, text]) => (
        <button key={key} type="button" className={`cs-in${side === key ? " active" : ""}`} aria-pressed={side === key} onClick={() => (side === key ? preview.stop() : preview.play(key))}>
          {text}
        </button>
      ))}
    </div>
  );
}
