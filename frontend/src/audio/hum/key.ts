import type { HummedNote } from "./notes";

const MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
export const PITCH_NAMES = ["Do", "Do♯", "Ré", "Mi♭", "Mi", "Fa", "Fa♯", "Sol", "La♭", "La", "Si♭", "Si"];

export type Mode = "major" | "minor";

export interface Key {
  tonic: number;
  mode: Mode;
  name: string;
  score: number;
}

function correlation(a: number[], b: number[]) {
  const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;
  const [ma, mb] = [mean(a), mean(b)];
  let num = 0, da = 0, db = 0;
  a.forEach((x, i) => {
    num += (x - ma) * (b[i] - mb);
    da += (x - ma) ** 2;
    db += (b[i] - mb) ** 2;
  });
  return da && db ? num / Math.sqrt(da * db) : 0;
}

export const keyName = (tonic: number, mode: Mode) => `${PITCH_NAMES[tonic]} ${mode === "major" ? "majeur" : "mineur"}`;

export function findKeys(notes: HummedNote[]): Key[] {
  const histogram = Array<number>(12).fill(0);
  for (const n of notes) histogram[((n.midi % 12) + 12) % 12] += n.end - n.start;
  const keys = (["major", "minor"] as const).flatMap((mode) =>
    PITCH_NAMES.map((_, tonic) => {
      const profile = mode === "major" ? MAJOR : MINOR;
      const rotated = profile.map((_, pc) => profile[(pc - tonic + 12) % 12]);
      return { tonic, mode, name: keyName(tonic, mode), score: correlation(histogram, rotated) };
    }),
  );
  return keys.sort((a, b) => b.score - a.score);
}
