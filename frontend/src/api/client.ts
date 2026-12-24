import type { AnswerResult, ModuleId, ModuleInfo, PublicExercise } from "./types";
import { grade, type Answers, type Exercise } from "./grading";
import modulesJson from "../data/modules.json";

const EXERCISES: Exercise[] = Object.values(
  import.meta.glob<Exercise[]>("../data/exercises/*.json", { eager: true, import: "default" }),
).flat();

const byModule = (moduleId: ModuleId) => EXERCISES.filter((e) => e.module === moduleId);

function toPublic<TParams>({ id, module, prompt, audioUrl, params, options }: Exercise): PublicExercise<TParams> {
  return { id, module, prompt, audioUrl, params: params as TParams | undefined, options };
}

export const MODULES: ModuleInfo[] = (modulesJson as Omit<ModuleInfo, "exerciseCount">[]).map((m) => ({
  ...m,
  exerciseCount: byModule(m.id).length,
}));

export function randomExercise<TParams>(moduleId: ModuleId): PublicExercise<TParams> {
  const batch = byModule(moduleId);
  if (!batch.length) throw new Error(`Aucun exercice pour le module ${moduleId}`);
  return toPublic<TParams>(batch[Math.floor(Math.random() * batch.length)]);
}

export function submitAnswer<K extends ModuleId, TResult = Answers[K]>(moduleId: K, exerciseId: string, answer: Answers[K]): AnswerResult<TResult> {
  const exercise = byModule(moduleId).find((e) => e.id === exerciseId);
  if (!exercise) throw new Error(`Exercice ${exerciseId} introuvable`);
  return grade<TResult>(exercise, answer);
}
