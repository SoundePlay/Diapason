import { useState } from "react";
import type { Option } from "../api/types";

interface QCMProps {
  options: Option[];
  multiple?: boolean;
  disabled?: boolean;
  onSubmit: (selectedIds: string[]) => void;
}

/** Reusable single- or multi-select QCM. Used by modules 1-4 and the QCM
 * variant of module 5. */
export function QCM({ options, multiple = false, disabled = false, onSubmit }: QCMProps) {
  const [selected, setSelected] = useState<Set<string>>(new Set());

  function toggle(id: string) {
    if (disabled) return;
    setSelected((prev) => {
      const next = new Set(multiple ? prev : []);
      if (multiple && prev.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  return (
    <div className="qcm">
      <div className="qcm-options" role={multiple ? "group" : "radiogroup"}>
        {options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            className={`qcm-option${selected.has(opt.id) ? " qcm-option--selected" : ""}`}
            aria-pressed={selected.has(opt.id)}
            disabled={disabled}
            onClick={() => toggle(opt.id)}
          >
            {opt.label}
          </button>
        ))}
      </div>
      <button
        type="button"
        className="btn btn--primary"
        disabled={disabled || selected.size === 0}
        onClick={() => onSubmit(Array.from(selected))}
      >
        Valider
      </button>
    </div>
  );
}
