import type { ModuleId } from "../api/types";

const STORAGE_KEY = "diapason.sessionScore.v1";
const STREAK_KEY = "diapason.streak.v1";

interface ModuleStats {
  attempts: number;
  correct: number;
  totalScore: number;
}

type ScoreState = Record<ModuleId, ModuleStats>;

interface StreakState {
  days: number;
  lastActiveDate: string;
}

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
  }
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function yesterdayKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}

function loadStreak(): StreakState {
  try {
    const raw = localStorage.getItem(STREAK_KEY);
    if (!raw) return { days: 0, lastActiveDate: "" };
    return JSON.parse(raw) as StreakState;
  } catch {
    return { days: 0, lastActiveDate: "" };
  }
}

function touchStreak() {
  const streak = loadStreak();
  const today = todayKey();
  if (streak.lastActiveDate === today) return;
  streak.days = streak.lastActiveDate === yesterdayKey() ? streak.days + 1 : 1;
  streak.lastActiveDate = today;
  try {
    localStorage.setItem(STREAK_KEY, JSON.stringify(streak));
  } catch {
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
  touchStreak();
}

export function getModuleStats(moduleId: ModuleId): ModuleStats {
  return load()[moduleId] ?? emptyStats();
}

export function getAllStats(): ScoreState {
  return load();
}

export function resetAll() {
  save({} as ScoreState);
  try {
    localStorage.removeItem(STREAK_KEY);
  } catch {
  }
}

export function accuracyPercent(stats: ModuleStats): number {
  if (stats.attempts === 0) return 0;
  return Math.round((stats.totalScore / stats.attempts) * 100);
}

export function getStreakDays(): number {
  const streak = loadStreak();
  const today = todayKey();
  if (streak.lastActiveDate !== today && streak.lastActiveDate !== yesterdayKey()) {
    return 0;
  }
  return streak.days;
}

interface OverallStats {
  totalAttempts: number;
  averageScorePercent: number;
}

export function getOverallStats(): OverallStats {
  const state = load();
  let totalAttempts = 0;
  let totalScore = 0;
  for (const stats of Object.values(state)) {
    totalAttempts += stats.attempts;
    totalScore += stats.totalScore;
  }
  return {
    totalAttempts,
    averageScorePercent: totalAttempts === 0 ? 0 : Math.round((totalScore / totalAttempts) * 100),
  };
}

const ATTEMPTS_PER_LEVEL = 15;

interface LevelInfo {
  level: number;
  attemptsToNext: number;
}

export function getLevelInfo(): LevelInfo {
  const { totalAttempts } = getOverallStats();
  const level = 1 + Math.floor(totalAttempts / ATTEMPTS_PER_LEVEL);
  const attemptsIntoLevel = totalAttempts % ATTEMPTS_PER_LEVEL;
  return { level, attemptsToNext: ATTEMPTS_PER_LEVEL - attemptsIntoLevel };
}

const CHALLENGES_KEY = "diapason.challenges.v1";

export function getDoneChallenges(): string[] {
  try {
    return JSON.parse(localStorage.getItem(CHALLENGES_KEY) ?? "[]") as string[];
  } catch {
    return [];
  }
}

export function recordChallenge(id: string) {
  const done = getDoneChallenges();
  if (!done.includes(id)) done.push(id);
  try {
    localStorage.setItem(CHALLENGES_KEY, JSON.stringify(done));
  } catch {
  }
  touchStreak();
}
