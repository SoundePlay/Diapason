import { useState } from "react";
import type { MixState } from "../../audio/mixer/state";
import { getDoneChallenges, recordChallenge } from "../../state/sessionScore";
import { CHALLENGES, INITIAL_MIX } from "./challenges";
import type { Sel } from "./selection";
import { savedMix } from "./store";

interface Desk {
  setMix: (mix: MixState) => void;
  setSel: (sel: Sel) => void;
  flush: () => void;
}

export function useChallenge({ setMix, setSel, flush }: Desk) {
  const [index, setIndex] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [hint, setHint] = useState(false);
  const [done, setDone] = useState(getDoneChallenges);
  const current = index === null ? null : CHALLENGES[index];

  function load(next: number | null) {
    flush();
    setIndex(next);
    setChecked(false);
    setHint(false);
    if (next === null) return setMix(savedMix("demo", INITIAL_MIX));
    setMix(CHALLENGES[next].setup(INITIAL_MIX));
    setSel(CHALLENGES[next].sel);
  }

  function verify(passed: boolean) {
    setChecked(true);
    if (!current || !passed) return;
    recordChallenge(current.id);
    setDone(getDoneChallenges());
  }

  return { index, current, checked, hint, done, load, verify, showHint: () => setHint(true), leave: () => setIndex(null) };
}

export type ChallengeControls = ReturnType<typeof useChallenge>;
