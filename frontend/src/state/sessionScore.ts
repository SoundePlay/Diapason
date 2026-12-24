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

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    return;
  }
}

const load = () => readJson(STORAGE_KEY, {} as ScoreState);
const loadStreak = (): StreakState => readJson(STREAK_KEY, { days: 0, lastActiveDate: "" });

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function yesterdayKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}

function touchStreak() {
  const streak = loadStreak();
  const today = todayKey();
  if (streak.lastActiveDate === today) return;
  streak.days = streak.lastActiveDate === yesterdayKey() ? streak.days + 1 : 1;
  streak.lastActiveDate = today;
  writeJson(STREAK_KEY, streak);
}

export function recordAttempt(moduleId: ModuleId, correct: boolean, score: number) {
  const state = load();
  const stats = state[moduleId] ?? emptyStats();
  stats.attempts += 1;
  stats.correct += correct ? 1 : 0;
  stats.totalScore += score;
  state[moduleId] = stats;
  writeJson(STORAGE_KEY, state);
  touchStreak();
}

export function getModuleStats(moduleId: ModuleId): ModuleStats {
  return load()[moduleId] ?? emptyStats();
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

export const getDoneChallenges = (): string[] => readJson(CHALLENGES_KEY, []);

export function recordChallenge(id: string) {
  const done = getDoneChallenges();
  if (!done.includes(id)) done.push(id);
  writeJson(CHALLENGES_KEY, done);
  touchStreak();
}
