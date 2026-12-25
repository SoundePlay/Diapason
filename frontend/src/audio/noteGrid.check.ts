import assert from "node:assert/strict";
import { lowOf, noteAt, pitchName, pitchRows, toggleNote } from "./noteGrid";

const doMajor = { tonic: 0, mode: "major" } as const;
assert.equal(pitchName(60), "Do3");
assert.equal(pitchName(45), "La1");

let notes = toggleNote([], 60, 4, 4, 32);
assert.deepEqual(notes, [{ midi: 60, step: 4, steps: 4, velocity: 100 }]);
assert.ok(noteAt(notes, 60, 7) && !noteAt(notes, 60, 8) && !noteAt(notes, 62, 4));
notes = toggleNote(notes, 60, 2, 4, 32);
assert.deepEqual(notes.map((n) => [n.step, n.steps]), [[2, 2], [4, 4]]);
notes = toggleNote(notes, 60, 6, 4, 32);
assert.deepEqual(notes.map((n) => n.step), [2]);
assert.equal(toggleNote([], 60, 30, 8, 32)[0].steps, 2);
assert.equal(toggleNote(notes, 64, 2, 1, 32).length, 2);

assert.equal(lowOf([], doMajor), 48);
assert.equal(lowOf([{ midi: 64, step: 0, steps: 1, velocity: 1 }], doMajor), 60);
assert.equal(lowOf([{ midi: 95, step: 0, steps: 1, velocity: 1 }], doMajor), 72);
assert.equal(pitchRows(60, doMajor, false, []).length, 15);
assert.equal(pitchRows(60, doMajor, true, []).length, 25);
assert.ok(pitchRows(60, doMajor, false, [{ midi: 61, step: 0, steps: 1, velocity: 1 }]).includes(61));
assert.equal(pitchRows(57, { tonic: 9, mode: "minor" }, false, [])[0], 81);
console.log("noteGrid.check ok");
