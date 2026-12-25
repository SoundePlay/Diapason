import { useEffect, useState } from "react";
import { bounce } from "../../../audio/mixer/bounce";
import { renderTracks } from "../../../audio/stems";
import { Modal } from "../../../components/Modal";
import { useConsole } from "../context";
import type { ShareSource } from "../share/SoundShare";
import { Finisher } from "./Finisher";

function useBounce({ buffers, shifts }: ShareSource) {
  const { mix } = useConsole();
  const [source, setSource] = useState<Float32Array[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    const render = async () => bounce(mix, buffers ?? (await renderTracks()), shifts);
    render().then(
      (channels) => live && setSource(channels),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [mix, buffers, shifts]);
  return { source, failed };
}

function FinalizePanel(props: ShareSource) {
  const { source, failed } = useBounce(props);
  if (failed) return <p role="status">Le son n'a pas pu être préparé sur cet appareil.</p>;
  if (!source) return <p role="status">Préparation du mix…</p>;
  return <Finisher source={source} />;
}

interface FinalizeButtonProps extends ShareSource {
  disabled: boolean;
  onOpen: () => void;
}

export function FinalizeButton({ disabled, onOpen, ...source }: FinalizeButtonProps) {
  const [open, setOpen] = useState(false);
  function show() {
    onOpen();
    setOpen(true);
  }
  return (
    <>
      <button type="button" className="btn-secondary" disabled={disabled} onClick={show}>
        Finaliser
      </button>
      <Modal open={open} title="Finaliser mon mix" onClose={() => setOpen(false)}>
        {open && <FinalizePanel {...source} />}
        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>
            Fermer
          </button>
        </div>
      </Modal>
    </>
  );
}
