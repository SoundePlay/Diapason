import { useState } from "react";
import { Modal } from "../../../components/Modal";
import { AiShare } from "./AiShare";
import { SettingsShare } from "./SettingsShare";
import { SoundShare, type ShareSource } from "./SoundShare";

export function ShareButton({ disabled, ...source }: ShareSource & { disabled: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn-secondary" disabled={disabled} onClick={() => setOpen(true)}>
        Partager mon mix
      </button>
      <Modal open={open} title="Partager mon mix" onClose={() => setOpen(false)}>
        <SoundShare {...source} />
        <SettingsShare />
        <AiShare {...source} />
        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>
            Fermer
          </button>
        </div>
      </Modal>
    </>
  );
}
