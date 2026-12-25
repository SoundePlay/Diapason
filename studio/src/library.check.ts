import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { addSkill, addSoundfont, instructions, MAX_SKILL, MAX_SKILLS, removeSkill, removeSoundfont, skills } from "./library";

const chunk = (id: string, body: Buffer) => Buffer.concat([Buffer.from(id, "latin1"), Buffer.from(new Uint32Array([body.length]).buffer), body]);
const record = Buffer.alloc(38);
record.write("Piano");
const bank = chunk("RIFF", Buffer.concat([Buffer.from("sfbk"), chunk("LIST", Buffer.concat([Buffer.from("pdta"), chunk("phdr", Buffer.concat([record, record]))]))]));

const dir = join(mkdtempSync(join(tmpdir(), "lib-")), "sons");
await addSoundfont(dir, "../Mes Cordés.SF2", Readable.from([bank]));
assert.deepEqual(readdirSync(dir), ["mes-cordes.sf2"]);
await assert.rejects(addSoundfont(dir, "mes cordes.sf3", Readable.from([bank])), /déjà/);
await assert.rejects(addSoundfont(dir, "faux.sf2", Readable.from([Buffer.from("pas une banque de sons")])), /lisible/);
await assert.rejects(addSoundfont(dir, "piano.exe", Readable.from([bank])), /sf2/);
assert.deepEqual(readdirSync(dir), ["mes-cordes.sf2"]);
assert.throws(() => removeSoundfont(dir, "fluidr3"), /inconnue/);
removeSoundfont(dir, "mes-cordes");
assert.ok(!existsSync(join(dir, "mes-cordes.sf2")));

const notes = join(mkdtempSync(join(tmpdir(), "lib-")), "skills");
const plain = instructions(notes);
addSkill(notes, "SKILL.md", "---\nname: Jazz manouche\ndescription: swing\n---\nPompe sur les quatre temps.");
addSkill(notes, "dub.md", "Basse en avant.");
assert.deepEqual(skills(notes), ["dub", "jazz-manouche"]);
assert.ok(instructions(notes).startsWith(plain) && instructions(notes).includes("Pompe sur les quatre temps."));
assert.throws(() => addSkill(notes, "x.md", "x".repeat(MAX_SKILL + 1)), /trop long/);
assert.throws(() => addSkill(notes, "x.sh", "rm"), /\.md/);
assert.throws(() => removeSkill(notes, "../dub"), /inconnu/);
for (let i = skills(notes).length; i < MAX_SKILLS; i++) addSkill(notes, `s${i}.md`, "a");
assert.throws(() => addSkill(notes, "trop.md", "a"), /maximum/);
addSkill(notes, "dub.md", "Basse très en avant.");
removeSkill(notes, "dub");
assert.ok(!instructions(notes).includes("Basse très en avant."));
console.log("library.check ok");
