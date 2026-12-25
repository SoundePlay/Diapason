import { useEffect, useRef, useState, type Dispatch, type FormEvent, type SetStateAction } from "react";
import { askClaude, claudeStatus, connectClaude, disconnectClaude, type ClaudeStatus } from "../../../api/chat";
import type { StudioFont } from "../../../api/studio";
import type { ChatEvent } from "../../../audio/change";
import type { ScoreNote } from "../../../audio/hum/rhythm";
import { ConfirmModal } from "../../../components/Modal";
import { applyChange, snapshot } from "./song";
import type { StudioChoices } from "./useChoices";

interface Line {
  who: "toi" | "claude";
  text: string;
}

export interface ChatProps {
  fonts: StudioFont[];
  choices: StudioChoices;
  onChoices: Dispatch<SetStateAction<StudioChoices>>;
  score: ScoreNote[];
  from: number;
  bars: number;
  bpm: number;
  keyName: string;
  edited: boolean;
  onScore: (notes: ScoreNote[] | null) => void;
}

function Connect({ onDone }: { onDone: (status: ClaudeStatus) => void }) {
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
        Connecte ta clé API Claude, créée sur platform.claude.com. L'usage est facturé sur ton compte API, à part de l'abonnement claude.ai. La clé reste sur ton ordinateur, dans le dossier studio-data.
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

export function ChatPanel({ fonts, choices, onChoices, score, from, bars, bpm, keyName, edited, onScore }: ChatProps) {
  const [claude, setClaude] = useState<ClaudeStatus | null>(null);
  const [model, setModel] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [before, setBefore] = useState<{ choices: StudioChoices; score: ScoreNote[] | null } | null>(null);
  const [confirming, setConfirming] = useState(false);
  const history = useRef<unknown[]>([]);
  const stop = useRef<AbortController | null>(null);
  useEffect(() => {
    claudeStatus().then(setClaude, (failure: Error) => setError(failure.message));
    return () => stop.current?.abort();
  }, []);

  if (!claude) return <p role="status">{error}</p>;
  if (!claude.connected) return <Connect onDone={setClaude} />;
  const chosen = model || claude.models[0].id;

  const restart = (next: string) => {
    setModel(next);
    setLines([]);
    history.current = [];
  };

  const send = async (e: FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || busy) return;
    const saved = { choices, score: edited ? score : null };
    const song = snapshot({ choices, score, from, bars, bpm, key: keyName, fonts });
    setDraft("");
    setError("");
    setBusy(true);
    setLines((all) => [...all, { who: "toi", text }, { who: "claude", text: "" }]);
    const receive = (event: ChatEvent) => {
      if (event.type === "text") setLines((all) => [...all.slice(0, -1), { who: "claude", text: all[all.length - 1].text + event.text }]);
      else if (event.type === "done") history.current = event.history;
      else if (event.type === "error") setError(event.message);
      else {
        setBefore(saved);
        const { change } = event;
        if (change.kind === "melody") onScore(change.notes.map((n) => ({ ...n, step: n.step + from })));
        else onChoices((current) => applyChange(current, change, fonts));
      }
    };
    stop.current = new AbortController();
    try {
      await askClaude({ model: chosen, history: history.current, song, text }, receive, stop.current.signal);
    } catch (failure) {
      if (!stop.current.signal.aborted) setError((failure as Error).message);
    }
    setBusy(false);
  };

  const revert = () => {
    onChoices(before!.choices);
    onScore(before!.score);
    setBefore(null);
  };

  return (
    <>
      <label className="studio-field">
        <span>Modèle</span>
        <select value={chosen} disabled={busy} onChange={(e) => restart(e.target.value)}>
          {claude.models.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </label>
      <p className="exercise-sub">Prix par million de tokens, envoyés puis reçus. Opus est le plus capable, Haiku le moins cher. Changer de modèle efface la conversation.</p>
      <div className="chat-log" role="log" aria-label="Conversation avec Claude">
        {lines.length === 0 && <p className="exercise-sub">Par exemple : « Ajoute une basse calme » ou « Fais une batterie plus house ». Claude reçoit les notes et la grille, pas ton enregistrement.</p>}
        {lines.map((line, i) => (
          <p key={i} className={`chat-${line.who}`}>
            {line.text || (busy && i === lines.length - 1 ? "Claude travaille…" : "")}
          </p>
        ))}
      </div>
      <form className="chat-form" onSubmit={(e) => void send(e)}>
        <input type="text" aria-label="Ta demande à Claude" placeholder="Ta demande" maxLength={4000} value={draft} onChange={(e) => setDraft(e.target.value)} />
        <button type="submit" className="btn-secondary" disabled={busy || !draft.trim()}>
          Envoyer
        </button>
      </form>
      <p role="status">{error}</p>
      <div className="share-actions">
        {busy && (
          <button type="button" className="cs-in" onClick={() => stop.current?.abort()}>
            Arrêter
          </button>
        )}
        {before && !busy && (
          <button type="button" className="cs-in" onClick={() => setConfirming(true)}>
            Annuler les changements de Claude
          </button>
        )}
        <button type="button" className="cs-in" disabled={busy} onClick={() => void disconnectClaude().then(setClaude)}>
          Retirer ma clé
        </button>
      </div>
      <ConfirmModal open={confirming} title="Annuler les changements de Claude ?" confirmLabel="Annuler les changements" onClose={() => setConfirming(false)} onConfirm={revert}>
        Le morceau revient à son état d'avant ta dernière demande, retouches à la main faites depuis comprises.
      </ConfirmModal>
    </>
  );
}
