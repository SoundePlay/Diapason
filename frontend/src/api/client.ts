import type { AnswerResult, ModuleId, ModuleInfo, PublicExercise } from "./types";

// The backend's origin — set at build time (see docs/ARCHITECTURE.md,
// "Déploiement Coolify/Traefik" in the README). Empty string only works
// when the frontend and backend truly share one origin (e.g. local dev
// through Vite's proxy); the recommended deployment puts them on separate
// subdomains, so this must be set to the backend's URL in that case.
const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "";

/** Resolves a backend-relative path (e.g. an exercise's `audioUrl` or
 * `sourceUrl`, both like "/audio/...") against API_BASE. Static assets are
 * served by the same Go backend as the JSON API, under the same origin. */
export function assetUrl(path: string): string {
  return `${API_BASE}${path}`;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(assetUrl(path), {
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
