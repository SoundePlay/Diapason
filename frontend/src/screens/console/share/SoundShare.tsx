import { useState } from "react";
import { bounce } from "../../../audio/mixer/bounce";
import { renderTracks } from "../../../audio/stems";
import { useConsole } from "../context";
import { download } from "./download";

export interface ShareSource {
  buffers: AudioBuffer[] | null;
  shifts: number[];
}

export function SoundShare({ buffers, shifts }: ShareSource) {
  const { mix } = useConsole();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");

  async function save() {
    setBusy(true);
    setStatus("");
    try {
      const { wav, clipped } = await bounce(mix, buffers ?? (await renderTracks()), shifts);
      download("diapason-mix.wav", wav);
      const size = `${Math.max(1, Math.round(wav.size / 1e6))} Mo`;
      setStatus(clipped ? `Téléchargé (${size}), mais le mix sature : baisse le Main et recommence.` : `Téléchargé (${size}).`);
    } catch {
      setStatus("Le son n'a pas pu être préparé sur cet appareil.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="share">
      <h3>Le son</h3>
      <p>Le mix tel qu'il sonne, sur une boucle. À envoyer à quelqu'un.</p>
      <button type="button" className="btn-secondary" disabled={busy} onClick={() => void save()}>
        {busy ? "Préparation…" : "Télécharger (WAV)"}
      </button>
      <p role="status">{status}</p>
    </section>
  );
}
