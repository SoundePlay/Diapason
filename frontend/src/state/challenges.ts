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

const CHALLENGES_KEY = "diapason.challenges.v1";

export const getDoneChallenges = (): string[] => readJson(CHALLENGES_KEY, []);

export function recordChallenge(id: string) {
  const done = getDoneChallenges();
  if (!done.includes(id)) done.push(id);
  writeJson(CHALLENGES_KEY, done);
}
