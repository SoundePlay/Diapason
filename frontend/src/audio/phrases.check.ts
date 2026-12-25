import assert from "node:assert/strict";
import { phraseAt, phrasesOf } from "./phrases";

const note = (step: number, steps = 2) => ({ midi: 60, step, steps, velocity: 90 });
const spaced = phrasesOf([note(4), note(7), note(12), note(14)]);
assert.deepEqual(spaced, [
  { step: 4, end: 9, notes: 2 },
  { step: 12, end: 16, notes: 2 },
]);
assert.equal(phraseAt(spaced, 8), 0);
assert.equal(phraseAt(spaced, 10), -1);
assert.equal(phraseAt(spaced, 12), 1);
const held = phrasesOf(Array.from({ length: 12 }, (_, i) => note(i * 4, 4)));
assert.deepEqual(held.map((p) => p.notes), [8, 4]);
assert.deepEqual(phrasesOf([]), []);
console.log("phrases.check ok");
