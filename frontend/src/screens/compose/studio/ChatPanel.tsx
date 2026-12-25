import { useEffect, useRef, useState, type Dispatch, type FormEvent, type SetStateAction } from "react";
import { aiStatus, askAi, disconnect, type AiStatus, type Provider } from "../../../api/chat";
import type { StudioFont } from "../../../api/studio";
import type { ChatEvent } from "../../../audio/change";
import type { ScoreNote } from "../../../audio/hum/rhythm";
import { ConfirmModal, Modal } from "../../../components/Modal";
import { ConnectChatGpt, ConnectClaude } from "./ChatConnect";
import { Skills } from "./Skills";
import { applyChange, snapshot } from "./song";
import type { StudioChoices } from "./useChoices";

const NAMES: Record<Provider, string> = { claude: "Claude", chatgpt: "ChatGPT" };
const GROUPS: Record<Provider, string> = { claude: "Claude (clé API)", chatgpt: "ChatGPT (ton abonnement)" };
const WELCOMED = "diapason.chatgpt.welcome";

interface Line {
  who: "toi" | "ia";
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

export function ChatPanel({ fonts, choices, onChoices, score, from, bars, bpm, keyName, edited, onScore }: ChatProps) {
  const [status, setStatus] = useState<AiStatus | null>(null);
  const [picked, setPicked] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [before, setBefore] = useState<{ choices: StudioChoices; score: ScoreNote[] | null } | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [welcomed, setWelcomed] = useState(() => !!localStorage.getItem(WELCOMED));
  const history = useRef<{ of: string; items: unknown[] }>({ of: "", items: [] });
  const stop = useRef<AbortController | null>(null);
  const waiting = !status?.chatgpt.connected;
  const fail = (failure: Error) => setError(failure.message);
  useEffect(() => () => stop.current?.abort(), []);
  useEffect(() => {
    aiStatus().then(setStatus, fail);
  }, []);
  useEffect(() => {
    if (!waiting) return;
    const back = () =>
      void aiStatus().then((next) => {
        setStatus(next);
        const first = next.chatgpt.models[0];
        if (first) setPicked((current) => current || `chatgpt:${first.id}`);
      }, fail);
    window.addEventListener("focus", back);
    return () => window.removeEventListener("focus", back);
  }, [waiting]);

  if (!status) return <p role="status">{error}</p>;
  const providers = (["claude", "chatgpt"] as const).filter((provider) => status[provider].connected);
  const options = providers.flatMap((provider) => status[provider].models.map((m) => ({ ...m, provider, value: `${provider}:${m.id}` })));
  const chosen = options.find((option) => option.value === picked) ?? options[0];
  const connections = (
    <>
      {!status.chatgpt.connected && <ConnectChatGpt />}
      {!status.claude.connected && <ConnectClaude onDone={setStatus} />}
    </>
  );
  const forget = (provider: Provider) => void disconnect(provider).then(setStatus, fail);
  const account = (
    <div className="share-actions">
      {status.claude.connected && (
        <button type="button" className="cs-in" disabled={busy} onClick={() => forget("claude")}>
          Retirer ma clé Claude
        </button>
      )}
      {status.chatgpt.connected && (
        <button type="button" className="cs-in" disabled={busy} onClick={() => forget("chatgpt")}>
          Se déconnecter de ChatGPT
        </button>
      )}
    </div>
  );
  const notices = [status.notice, status.chatgpt.error, error].filter(Boolean).join(" ");

  if (!chosen)
    return (
      <>
        <p role="status">{notices}</p>
        {connections}
        {account}
      </>
    );

  const restart = (next: string) => {
    setPicked(next);
    setLines([]);
    history.current = { of: "", items: [] };
  };

  const send = async (e: FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || busy) return;
    const saved = { choices, score: edited ? score : null };
    const song = snapshot({ choices, score, from, bars, bpm, key: keyName, fonts });
    const items = history.current.of === chosen.value ? history.current.items : [];
    setDraft("");
    setError("");
    setBusy(true);
    setLines((all) => [...all, { who: "toi", text }, { who: "ia", text: "" }]);
    const receive = (event: ChatEvent) => {
      if (event.type === "text") setLines((all) => [...all.slice(0, -1), { who: "ia", text: all[all.length - 1].text + event.text }]);
      else if (event.type === "done") history.current = { of: chosen.value, items: event.history };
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
      await askAi({ provider: chosen.provider, model: chosen.id, history: items, song, text }, receive, stop.current.signal);
    } catch (failure) {
      if (!stop.current.signal.aborted) fail(failure as Error);
    }
    setBusy(false);
  };

  const dismiss = () => {
    localStorage.setItem(WELCOMED, "1");
    setWelcomed(true);
  };

  const revert = () => {
    onChoices(before!.choices);
    onScore(before!.score);
    setBefore(null);
  };

  const name = NAMES[chosen.provider];

  return (
    <>
      <label className="studio-field">
        <span>Modèle</span>
        <select value={chosen.value} disabled={busy} onChange={(e) => restart(e.target.value)}>
          {providers.map((provider) => (
            <optgroup key={provider} label={GROUPS[provider]}>
              {options
                .filter((option) => option.provider === provider)
                .map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.name}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </label>
      {chosen.provider === "claude" ? (
        <p className="exercise-sub">Prix par million de tokens, envoyés puis reçus. Opus est le plus capable, Haiku le moins cher. Changer de modèle efface la conversation.</p>
      ) : (
        <p className="exercise-sub">
          Utilise ton abonnement ChatGPT{status.chatgpt.email ? ` (${status.chatgpt.email})` : ""}.{" "}
          <a href="https://chatgpt.com/settings/usage" target="_blank" rel="noreferrer">
            Gérer l'usage
          </a>
          . Changer de modèle efface la conversation.
        </p>
      )}
      <div className="chat-log" role="log" aria-label="Conversation avec l'IA">
        {lines.length === 0 && <p className="exercise-sub">Par exemple : « Ajoute une basse calme » ou « Fais une batterie plus house ». {name} reçoit les notes, la grille et les paroles, pas ton enregistrement.</p>}
        {lines.map((line, i) => (
          <p key={i} className={`chat-${line.who}`}>
            {line.text || (busy && i === lines.length - 1 ? `${name} travaille…` : "")}
          </p>
        ))}
      </div>
      <form className="chat-form" onSubmit={(e) => void send(e)}>
        <input type="text" aria-label={`Ta demande à ${name}`} placeholder="Ta demande" maxLength={4000} value={draft} onChange={(e) => setDraft(e.target.value)} />
        <button type="submit" className="btn-secondary" disabled={busy || !draft.trim()}>
          Envoyer
        </button>
      </form>
      <p role="status">{notices}</p>
      <div className="share-actions">
        {busy && (
          <button type="button" className="cs-in" onClick={() => stop.current?.abort()}>
            Arrêter
          </button>
        )}
        {before && !busy && (
          <button type="button" className="cs-in" onClick={() => setConfirming(true)}>
            Annuler les changements de l'IA
          </button>
        )}
      </div>
      {!(status.claude.connected && status.chatgpt.connected) && (
        <details>
          <summary>Connecter une autre IA</summary>
          {connections}
        </details>
      )}
      <Skills disabled={busy} onChange={() => restart(chosen.value)} />
      {account}
      <ConfirmModal open={confirming} title="Annuler les changements de l'IA ?" confirmLabel="Annuler les changements" onClose={() => setConfirming(false)} onConfirm={revert}>
        Le morceau revient à son état d'avant ta dernière demande, retouches à la main faites depuis comprises.
      </ConfirmModal>
      <Modal open={status.chatgpt.connected && !welcomed} title="Tu utilises ton abonnement ChatGPT" onClose={dismiss}>
        <p>Les demandes faites à ChatGPT dans Diapason comptent dans ton abonnement. Tu gères cet usage dans les réglages de ChatGPT.</p>
        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={dismiss}>
            Compris
          </button>
        </div>
      </Modal>
    </>
  );
}
