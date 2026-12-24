import { useState } from "react";
import { randomExercise, submitAnswer } from "../../api/client";
import type { Answers } from "../../api/grading";
import type { AnswerResult, ModuleId } from "../../api/types";
import { recordAttempt } from "../../state/sessionScore";

export function useExercise<K extends ModuleId, TParams = unknown>(moduleId: K) {
  const [exercise] = useState(() => randomExercise<TParams>(moduleId));
  const [result, setResult] = useState<AnswerResult<Answers[K]> | null>(null);

  function submit(answer: Answers[K]) {
    const next = submitAnswer(moduleId, exercise.id, answer);
    setResult(next);
    recordAttempt(moduleId, next.correct, next.score);
  }

  return { exercise, result, submit };
}
