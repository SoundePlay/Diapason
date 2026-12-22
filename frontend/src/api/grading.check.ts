// Self-check for grading.ts. Run: npm run check
import { grade, type Exercise } from "./grading";
import { readdirSync, readFileSync } from "node:fs";
import { STEM_ROLE, VOICE } from "../audio/extracts";
import { COMPRESSION_START, GATE_START } from "./startSettings";

const dir = "src/data/exercises"; // npm runs scripts from frontend/
const all: Exercise[] = readdirSync(dir).flatMap((f) => JSON.parse(readFileSync(`${dir}/${f}`, "utf8")));

// Every exercise is solvable: its own answer scores 1.
for (const ex of all) {
  const r = grade(ex, ex.answer);
  if (!r.correct || Math.abs(r.score - 1) > 1e-9) throw new Error(`${ex.id}: own answer graded ${JSON.stringify(r)}`);
}

// Synthesized extracts: the JSON answer must match what the params render.
for (const ex of all) {
  const p = ex.params as any;
  const ok =
    ex.module === "presence-detection" ? ex.answer.present === p.tracks.includes(p.ask)
    : ex.module === "instrument-role" ? p.tracks.includes(p.focus) && ex.answer.optionId === STEM_ROLE[p.focus as keyof typeof STEM_ROLE]
    : ex.module === "choir-tessitura" ? ex.answer.optionId === p.voice && p.notes.every((n: number) => n >= VOICE[p.voice as keyof typeof VOICE].lo && n <= VOICE[p.voice as keyof typeof VOICE].hi)
    : true;
  if (!ok) throw new Error(`${ex.id}: answer does not match its synth params`);
}

// No matching exercise is passed by validating without touching anything.
for (const ex of all) {
  const start =
    ex.module === "compression-match" ? COMPRESSION_START
    : ex.module === "gate-match" ? GATE_START
    : ex.module === "drum-eq-match" ? { bands: ex.answer.bands.map((b: { freq: number }) => ({ freq: b.freq, gainDb: 0 })) }
    : null;
  if (start && grade(ex, start).correct) throw new Error(`${ex.id}: passes without touching anything`);
}

const pick = (module: string) => all.find((e) => e.module === module)!;
const gate = pick("gate-match");
const far = grade(gate, { thresholdDb: gate.answer.thresholdDb + 24, attackSec: 0.3, holdSec: 0.5, releaseSec: 1 });
if (far.correct) throw new Error("gate: far-off answer graded correct");

const multi = pick("instrument-recognition");
const wrong = multi.options!.find((o) => !multi.answer.optionIds.includes(o.id))!.id;
const half = grade(multi, { optionIds: [...multi.answer.optionIds, wrong] });
if (half.correct || !(half.score > 0 && half.score < 1)) throw new Error(`multi: partial pick scored ${half.score}`);

console.log(`ok grading (${all.length} exercises)`);
