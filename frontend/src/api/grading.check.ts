// Self-check for grading.ts. Run: npm run check
import { grade, type Exercise } from "./grading";
import { readdirSync, readFileSync } from "node:fs";

const dir = "src/data/exercises"; // npm runs scripts from frontend/
const all: Exercise[] = readdirSync(dir).flatMap((f) => JSON.parse(readFileSync(`${dir}/${f}`, "utf8")));

// Every exercise is solvable: its own answer scores 1.
for (const ex of all) {
  const r = grade(ex, ex.answer);
  if (!r.correct || Math.abs(r.score - 1) > 1e-9) throw new Error(`${ex.id}: own answer graded ${JSON.stringify(r)}`);
}

const pick = (module: string) => all.find((e) => e.module === module)!;
const gate = pick("gate-match");
const far = grade(gate, { thresholdDb: gate.answer.thresholdDb + 24, attackSec: 0.3, holdSec: 0.5, releaseSec: 1 });
if (far.correct) throw new Error("gate: far-off answer graded correct");

const multi = pick("instrument-recognition");
const half = grade(multi, { optionIds: [multi.answer.optionIds[0]] });
if (half.correct || !(half.score > 0 && half.score < 1)) throw new Error(`multi: partial pick scored ${half.score}`);

console.log(`ok grading (${all.length} exercises)`);
