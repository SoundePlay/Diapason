import type { AnswerResult, ModuleId, ModuleInfo, PublicExercise } from "./types";
import { grade, type Exercise } from "./grading";
import modulesJson from "../data/modules.json";

// The site is fully static: modules and exercises are bundled from
// src/data, audio is served from public/audio, grading runs in grading.ts.
// The functions stay async so modules don't care where the data lives.

const EXERCISES: Exercise[] = Object.values(
  import.meta.glob<Exercise[]>("../data/exercises/*.json", { eager: true, import: "default" }),
).flat();

const byModule = (moduleId: ModuleId) => EXERCISES.filter((e) => e.module === moduleId);

/** The exercise without its answer, explanation and tolerance. */
function toPublic<TParams>({ answer: _a, explanation: _e, tolerance: _t, ...pub }: Exercise) {
  return pub as PublicExercise<TParams>;
}

export async function listModules(): Promise<ModuleInfo[]> {
  return (modulesJson as Omit<ModuleInfo, "exerciseCount">[]).map((m) => ({
    ...m,
    exerciseCount: byModule(m.id).length,
  }));
}

export async function listExercises<TParams>(moduleId: ModuleId): Promise<PublicExercise<TParams>[]> {
  return byModule(moduleId).map((e) => toPublic<TParams>(e));
}

export async function randomExercise<TParams>(moduleId: ModuleId): Promise<PublicExercise<TParams>> {
  const batch = byModule(moduleId);
  if (!batch.length) throw new Error(`Aucun exercice pour le module ${moduleId}`);
  return toPublic<TParams>(batch[Math.floor(Math.random() * batch.length)]);
}

export async function submitAnswer<TAnswer, TResultAnswer = TAnswer>(
  moduleId: ModuleId,
  exerciseId: string,
  answer: TAnswer,
): Promise<AnswerResult<TResultAnswer>> {
  const ex = byModule(moduleId).find((e) => e.id === exerciseId);
  if (!ex) throw new Error(`Exercice ${exerciseId} introuvable`);
  return grade<TResultAnswer>(ex, answer);
}
