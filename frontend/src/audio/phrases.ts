import { STEPS_PER_BAR } from "./drumGrid";
import type { ScoreNote } from "./hum/rhythm";

const REST = 2;
const LONGEST = 2 * STEPS_PER_BAR;

export interface Phrase {
  step: number;
  end: number;
  notes: number;
}

export function phrasesOf(score: ScoreNote[]) {
  const phrases: Phrase[] = [];
  for (const { step, steps } of [...score].sort((a, b) => a.step - b.step)) {
    const last = phrases[phrases.length - 1];
    if (!last || step - last.end >= REST || step - last.step >= LONGEST) phrases.push({ step, end: step + steps, notes: 1 });
    else {
      last.end = Math.max(last.end, step + steps);
      last.notes++;
    }
  }
  return phrases;
}

export const phraseAt = (phrases: Phrase[], step: number) => phrases.findIndex((p) => step >= p.step && step < p.end);
