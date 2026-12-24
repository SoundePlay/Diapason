import { grade, type Exercise } from "./grading";
import type { EqMatchAnswer, GateAnswer } from "./types";
import { readdirSync, readFileSync } from "node:fs";
import { STEM_ROLE, VOICE } from "../audio/extracts";
import { COMPRESSION_START, GATE_START } from "./startSettings";

const dir = "src/data/exercises";
const all: Exercise[] = readdirSync(dir).flatMap((f) => JSON.parse(readFileSync(`${dir}/${f}`, "utf8")));

for (const ex of all) {
  const r = grade(ex, ex.answer);
  if (!r.correct || Math.abs(r.score - 1) > 1e-9) throw new Error(`${ex.id}: own answer graded ${JSON.stringify(r)}`);
}

for (const ex of all) {
  const p = ex.params as { tracks: string[]; ask: string; focus: string; voice: keyof typeof VOICE; notes: number[] };
  const answer = ex.answer as { present: boolean; optionId: string };
  const ok =
    ex.module === "presence-detection" ? answer.present === p.tracks.includes(p.ask)
    : ex.module === "instrument-role" ? p.tracks.includes(p.focus) && answer.optionId === STEM_ROLE[p.focus as keyof typeof STEM_ROLE]
    : ex.module === "choir-tessitura" ? answer.optionId === p.voice && p.notes.every((n) => n >= VOICE[p.voice].lo && n <= VOICE[p.voice].hi)
    : true;
  if (!ok) throw new Error(`${ex.id}: answer does not match its synth params`);
}

for (const ex of all) {
  const start =
    ex.module === "compression-match" ? COMPRESSION_START
    : ex.module === "gate-match" ? GATE_START
    : ex.module === "drum-eq-match" ? { bands: (ex.answer as EqMatchAnswer).bands.map((b) => ({ freq: b.freq, gainDb: 0 })) }
    : null;
  if (start && grade(ex, start).correct) throw new Error(`${ex.id}: passes without touching anything`);
}

const pick = (module: string) => all.find((e) => e.module === module)!;
const gate = pick("gate-match");
const far = grade(gate, { thresholdDb: (gate.answer as GateAnswer).thresholdDb + 24, attackSec: 0.3, holdSec: 0.5, releaseSec: 1 });
if (far.correct) throw new Error("gate: far-off answer graded correct");

const multi = pick("instrument-recognition");
const { optionIds } = multi.answer as { optionIds: string[] };
const wrong = multi.options!.find((o) => !optionIds.includes(o.id))!.id;
const half = grade(multi, { optionIds: [...optionIds, wrong] });
if (half.correct || !(half.score > 0 && half.score < 1)) throw new Error(`multi: partial pick scored ${half.score}`);

console.log(`ok grading (${all.length} exercises)`);
