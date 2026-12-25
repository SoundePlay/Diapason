import { useState } from "react";
import { renderTracks } from "../../../audio/stems";
import { useConsole } from "../context";
import type { ShareSource } from "./SoundShare";
import { mixSummary } from "./summary";

export function AiShare({ buffers, shifts }: ShareSource) {
  const { mix } = useConsole();
  const [goal, setGoal] = useState("");
  const [status, setStatus] = useState("");
  const [manual, setManual] = useState("");

  async function copy() {
    const text = mixSummary(mix, buffers ?? (await renderTracks()), shifts, goal);
    try {
      await navigator.clipboard.writeText(text);
      setManual("");
      setStatus("Résumé copié. Colle-le dans l'assistant de ton choix.");
    } catch {
      setManual(text);
      setStatus("Copie refusée par le navigateur : sélectionne le texte ci-dessous.");
    }
  }

  return (
    <section className="share">
      <h3>Un avis d'IA</h3>
      <p>Tes réglages en texte. L'IA n'entend rien : elle te pose des questions.</p>
      <textarea aria-label="Ce que tu cherchais" placeholder="Ce que tu cherchais (ex. : la voix devant, sans siffler)" value={goal} onChange={(e) => setGoal(e.target.value)} />
      <button type="button" className="btn-secondary" onClick={() => void copy()}>
        Copier le résumé
      </button>
      <p role="status">{status}</p>
      {manual && <textarea aria-label="Résumé à copier" readOnly value={manual} />}
    </section>
  );
}
