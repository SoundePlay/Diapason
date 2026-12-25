import { useState, type ChangeEvent } from "react";
import { useConsole } from "../context";
import { download } from "./download";
import { readSettings, settingsFile } from "./settings";

export function SettingsShare() {
  const { mix, actions } = useConsole();
  const [status, setStatus] = useState("");

  async function open(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      actions.patch(readSettings(await file.text(), mix));
      setStatus("Réglages appliqués.");
    } catch (error) {
      setStatus((error as Error).message);
    }
  }

  return (
    <section className="share">
      <h3>Les réglages</h3>
      <p>Pour rouvrir le mix dans Diapason, avec les mêmes pistes.</p>
      <div className="share-actions">
        <button type="button" className="btn-secondary" onClick={() => download("diapason-reglages.json", settingsFile(mix))}>
          Exporter
        </button>
        <label className="btn-secondary">
          Ouvrir un fichier reçu
          <input type="file" accept=".json,application/json" onChange={(e) => void open(e)} />
        </label>
      </div>
      <p role="status">{status}</p>
    </section>
  );
}
