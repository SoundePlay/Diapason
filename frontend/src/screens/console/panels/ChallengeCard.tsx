import { Check, Lightbulb, RotateCcw, X } from "lucide-react";
import type { MixState } from "../../../audio/mixer/state";
import { CHALLENGES, type Challenge } from "../challenges";
import type { ChallengeControls } from "../useChallenge";

function Criteria({ challenge, mix }: { challenge: Challenge; mix: MixState }) {
  return (
    <ul className="ch-criteria">
      {challenge.criteria.map((k) => {
        const ok = k.ok(mix);
        return (
          <li key={k.label} className={ok ? "ok" : "ko"}>
            {ok ? <Check className="icon" size={15} aria-label="ok" /> : <X className="icon" size={15} aria-label="pas encore" />}
            {k.label}
          </li>
        );
      })}
    </ul>
  );
}

function Actions({ controls, passed }: { controls: ChallengeControls; passed: boolean }) {
  const { index, checked, hint, load, verify, showHint } = controls;
  return (
    <div className="ch-actions">
      <button type="button" className="btn-primary" onClick={() => verify(passed)}>
        Vérifier
      </button>
      {!hint && (
        <button type="button" className="btn-secondary" onClick={showHint}>
          <Lightbulb className="icon" size={16} />
          Indice
        </button>
      )}
      <button type="button" className="btn-secondary" onClick={() => load(index)}>
        <RotateCcw className="icon" size={16} />
        Recommencer
      </button>
      {checked && passed && index! + 1 < CHALLENGES.length && (
        <button type="button" className="btn-secondary" onClick={() => load(index! + 1)}>
          Défi suivant
        </button>
      )}
    </div>
  );
}

export function ChallengeCard({ challenge, controls, mix }: { challenge: Challenge; controls: ChallengeControls; mix: MixState }) {
  const { checked, hint } = controls;
  const passed = challenge.criteria.every((k) => k.ok(mix));
  return (
    <div className="ch-card">
      <h2>{challenge.title}</h2>
      <p>{challenge.brief}</p>
      {hint && <p className="ch-hint">{challenge.hint}</p>}
      {checked && <Criteria challenge={challenge} mix={mix} />}
      {checked && passed && <p className="ch-passed">Défi réussi. Écoute le résultat, puis passe au suivant.</p>}
      <Actions controls={controls} passed={passed} />
    </div>
  );
}
