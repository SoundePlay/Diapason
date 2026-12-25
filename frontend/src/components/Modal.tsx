import { useEffect, useRef, type ReactNode } from "react";

interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

export function Modal({ open, title, onClose, children }: ModalProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    else if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={dialog} className="modal" aria-label={title} onClose={(e) => e.target === e.currentTarget && onClose()} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-body">
        <h2>{title}</h2>
        {children}
      </div>
    </dialog>
  );
}

interface ConfirmModalProps extends ModalProps {
  confirmLabel: string;
  onConfirm: () => void;
}

export function ConfirmModal({ confirmLabel, onConfirm, children, ...modal }: ConfirmModalProps) {
  function confirm() {
    modal.onClose();
    onConfirm();
  }
  return (
    <Modal {...modal}>
      <p>{children}</p>
      <div className="modal-actions">
        <button type="button" className="btn-secondary" onClick={modal.onClose}>
          Annuler
        </button>
        <button type="button" className="btn-danger" onClick={confirm}>
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
