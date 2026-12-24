import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";

const phoneQuery = window.matchMedia("(max-width: 640px), (max-height: 500px) and (pointer: coarse)");

export function usePhone() {
  return useSyncExternalStore(
    (changed) => {
      phoneQuery.addEventListener("change", changed);
      return () => phoneQuery.removeEventListener("change", changed);
    },
    () => phoneQuery.matches,
  );
}

export function Sheet({ phone, open, title, onClose, children }: { phone: boolean; open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    else if (!open && d.open) d.close();
  }, [open, phone]);
  if (!phone) return <>{children}</>;
  return (
    <dialog ref={dialog} className="sheet" aria-label={title} onClose={(e) => e.target === e.currentTarget && onClose()}>
      <header>
        <h2>{title}</h2>
        <button type="button" className="cs-in" onClick={onClose}>
          Fermer
        </button>
      </header>
      {open && <div className="sheet-body">{children}</div>}
    </dialog>
  );
}
