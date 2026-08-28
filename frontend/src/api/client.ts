import type { AnswerResult, ModuleId, ModuleInfo, PublicExercise } from "./types";

// Same-origin in production (Traefik routes /api to the Go backend);
// overridable at build time for split deployments.
const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(body.error ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export function listModules(): Promise<ModuleInfo[]> {
  return request("/api/modules");
}

export function listExercises<TParams>(
  moduleId: ModuleId,
): Promise<PublicExercise<TParams>[]> {
  return request(`/api/modules/${moduleId}/exercises`);
}

export function randomExercise<TParams>(
  moduleId: ModuleId,
): Promise<PublicExercise<TParams>> {
  return request(`/api/modules/${moduleId}/exercises/random`);
}

export function submitAnswer<TAnswer, TResultAnswer = TAnswer>(
  moduleId: ModuleId,
  exerciseId: string,
  answer: TAnswer,
): Promise<AnswerResult<TResultAnswer>> {
  return request(`/api/modules/${moduleId}/exercises/${exerciseId}/answer`, {
    method: "POST",
    body: JSON.stringify({ answer }),
  });
}
