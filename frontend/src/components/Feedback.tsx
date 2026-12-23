import { Check, X } from "lucide-react";

interface FeedbackProps {
  correct: boolean;
  score: number;
  explanation: string;
  onNext: () => void;
}

export function Feedback({ correct, score, explanation, onNext }: FeedbackProps) {
  return (
    <div className={`feedback${correct ? " feedback--correct" : " feedback--wrong"}`} role="status">
      <p className="feedback-headline">
        {correct ? <Check className="icon" size={18} /> : <X className="icon" size={18} />}
        {correct ? "Correct" : "Pas tout à fait"} — {Math.round(score * 100)}%
      </p>
      <p className="feedback-explanation">{explanation}</p>
      <button type="button" className="submit" onClick={onNext}>
        Exercice suivant
      </button>
    </div>
  );
}
