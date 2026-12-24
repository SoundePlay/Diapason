import { useState } from "react";
import { randomExercise, submitAnswer } from "../../api/client";
import type { Answers } from "../../api/grading";
import type { AnswerResult, ModuleId } from "../../api/types";

export function useExercise<K extends ModuleId, TParams = unknown>(moduleId: K) {
  const [exercise] = useState(() => randomExercise<TParams>(moduleId));
  const [result, setResult] = useState<AnswerResult<Answers[K]> | null>(null);

  function submit(answer: Answers[K]) {
    setResult(submitAnswer(moduleId, exercise.id, answer));
  }

  return { exercise, result, submit };
}
