import { useState } from "react";
import { ConfirmModal } from "./Modal";

interface AddedListProps {
  label: string;
  names: string[];
  warning: string;
  disabled?: boolean;
  onPick?: (name: string) => void;
  onRemove: (name: string) => void;
}

export function AddedList({ label, names, warning, disabled, onPick, onRemove }: AddedListProps) {
  const [removing, setRemoving] = useState("");
  return (
    <>
      <ul className="added-list" aria-label={label}>
        {names.map((name) => (
          <li key={name}>
            {onPick ? (
              <button type="button" className="cs-in" onClick={() => onPick(name)}>
                {name}
              </button>
            ) : (
              <span>{name}</span>
            )}
            <button type="button" className="cs-in" aria-label={`Retirer ${name}`} disabled={disabled} onClick={() => setRemoving(name)}>
              ✕
            </button>
          </li>
        ))}
      </ul>
      <ConfirmModal open={!!removing} title={`Retirer « ${removing} » ?`} confirmLabel="Retirer" onClose={() => setRemoving("")} onConfirm={() => onRemove(removing)}>
        {warning}
      </ConfirmModal>
    </>
  );
}
