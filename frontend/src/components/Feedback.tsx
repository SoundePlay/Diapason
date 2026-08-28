interface FeedbackProps {
  correct: boolean;
  score: number; // 0..1
  explanation: string;
  onNext: () => void;
}

/** Immediate feedback shown after any exercise is answered: correct/wrong,
 * a short pedagogical explanation, and a way to move on. */
export function Feedback({ correct, score, explanation, onNext }: FeedbackProps) {
  return (
    <div className={`feedback${correct ? " feedback--correct" : " feedback--wrong"}`} role="status">
      <p className="feedback-headline">
        {correct ? "✓ Correct" : "✗ Pas tout à fait"}
        {" — "}
        {Math.round(score * 100)}%
      </p>
      <p className="feedback-explanation">{explanation}</p>
      <button type="button" className="btn btn--primary" onClick={onNext}>
        Exercice suivant
      </button>
    </div>
  );
}
