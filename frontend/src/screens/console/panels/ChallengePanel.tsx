import { Check } from "lucide-react";
import type { MixState } from "../../../audio/mixer/state";
import { CHALLENGES } from "../challenges";
import type { ChallengeControls } from "../useChallenge";
import { ChallengeCard } from "./ChallengeCard";

function ChallengeTabs({ controls: { index, done, load } }: { controls: ChallengeControls }) {
  return (
    <div className="ch-tabs">
      <button type="button" className={`ch-tab${index === null ? " active" : ""}`} onClick={() => load(null)}>
        Mode libre
      </button>
      {CHALLENGES.map((c, i) => (
        <button key={c.id} type="button" className={`ch-tab${index === i ? " active" : ""}`} aria-pressed={index === i} title={c.title} onClick={() => load(i)}>
          {done.includes(c.id) && <Check className="icon" size={13} aria-label="réussi" />}
          Défi {i + 1}
        </button>
      ))}
      <span className="ch-count">
        {done.length}/{CHALLENGES.length} réussis
      </span>
    </div>
  );
}

export function ChallengePanel({ controls, mix }: { controls: ChallengeControls; mix: MixState }) {
  return (
    <section className="challenges" aria-label="Défis guidés">
      <ChallengeTabs controls={controls} />
      {controls.current && <ChallengeCard challenge={controls.current} controls={controls} mix={mix} />}
    </section>
  );
}
