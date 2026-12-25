import { useState, type FormEvent } from "react";
import { connectClaude, type AiStatus } from "../../../api/chat";

export function ConnectChatGpt() {
  return (
    <>
      <p className="exercise-sub">Utilise ton abonnement ChatGPT : la demande compte dans ses limites d'usage. La connexion s'ouvre dans un nouvel onglet, depuis l'ordinateur où tourne Diapason.</p>
      <a className="btn-secondary chat-signin" href="/api/chatgpt/login" target="_blank" rel="noreferrer">
        Continue with ChatGPT
      </a>
    </>
  );
}

export function ConnectClaude({ onDone }: { onDone: (status: AiStatus) => void }) {
  const [key, setKey] = useState("");
  const [status, setStatus] = useState("");
  const connect = (e: FormEvent) => {
    e.preventDefault();
    setStatus("Vérification…");
    connectClaude(key).then(onDone, (error: Error) => setStatus(error.message));
  };
  return (
    <form onSubmit={connect}>
      <p className="exercise-sub">
        Ou connecte une clé API Claude, créée sur platform.claude.com. L'usage est facturé sur ton compte API, à part de l'abonnement claude.ai. La clé reste sur ton ordinateur, dans le dossier studio-data.
      </p>
      <label className="studio-field">
        <span>Clé API</span>
        <input type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} />
      </label>
      <button type="submit" className="btn-secondary" disabled={!key.trim()}>
        Connecter Claude
      </button>
      <p role="status">{status}</p>
    </form>
  );
}
