import assert from "node:assert/strict";
import { applied, countSyllables, rhymes } from "./words";

const counts: [string, number][] = [
  ["Je chante la nuit", 5],
  ["Une chanson", 4],
  ["Une étoile", 3],
  ["Elles chantent encore", 6],
  ["L’amour, toujours l'amour !", 6],
  ["J'aime aujourd'hui", 4],
  ["Peut-être qu'il viendra", 5],
  ["Mon zorglub", 3],
  ["", 0],
];
for (const [line, expected] of counts) assert.equal(countSyllables(line), expected, line);

const found = rhymes("Amour");
assert.ok(found.find((g) => g.syllables === 1)!.words.includes("jour"));
assert.ok(found.find((g) => g.syllables === 2)!.words.includes("toujours"));
assert.ok(found.every((g) => g.words.length <= 12 && !g.words.includes("amour")));
assert.ok(rhymes("nuit").flatMap((g) => g.words).includes("lui"));
assert.ok(rhymes("aimé").flatMap((g) => g.words).every((w) => !["été", "parlé"].includes(w)));
assert.deepEqual(rhymes("zorglub"), []);

const song = { phrases: [{ notes: 5 }, { notes: 4 }] };
assert.equal(applied({ kind: "lyrics", lines: ["Je chante la nuit", "Une chanson"] }, song), "Appliqué.");
assert.match(applied({ kind: "lyrics", lines: ["Je chante", ""] }, song), /phrase 1 : 2 syllabes pour 5 notes/);
console.log("words.check ok");
