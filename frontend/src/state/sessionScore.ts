import type { ModuleId } from "../api/types";

const STORAGE_KEY = "diapason.sessionScore.v1";

interface ModuleStats {
  attempts: number;
  correct: number;
  totalScore: number; // sum of 0..1 scores, for an average
}

type ScoreState = Record<ModuleId, ModuleStats>;

function emptyStats(): ModuleStats {
  return { attempts: 0, correct: 0, totalScore: 0 };
}

function load(): ScoreState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {} as ScoreState;
    return JSON.parse(raw) as ScoreState;
  } catch {
    return {} as ScoreState;
  }
}

function save(state: ScoreState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // localStorage unavailable (private mode, quota) — score just won't persist.
  }
}

export function recordAttempt(moduleId: ModuleId, correct: boolean, score: number) {
  const state = load();
  const stats = state[moduleId] ?? emptyStats();
  stats.attempts += 1;
  stats.correct += correct ? 1 : 0;
  stats.totalScore += score;
  state[moduleId] = stats;
  save(state);
}

export function getModuleStats(moduleId: ModuleId): ModuleStats {
  return load()[moduleId] ?? emptyStats();
}

export function getAllStats(): ScoreState {
  return load();
}

export function resetAll() {
  save({} as ScoreState);
}

export function accuracyPercent(stats: ModuleStats): number {
  if (stats.attempts === 0) return 0;
  return Math.round((stats.totalScore / stats.attempts) * 100);
}
