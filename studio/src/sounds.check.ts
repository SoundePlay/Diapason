import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parsePresets, presetsOf, soundfonts } from "./sounds";

const chunk = (id: string, body: Buffer) => Buffer.concat([Buffer.from(id, "latin1"), Buffer.from(new Uint32Array([body.length]).buffer), body, Buffer.alloc(body.length & 1)]);
const list = (type: string, ...chunks: Buffer[]) => chunk("LIST", Buffer.concat([Buffer.from(type, "latin1"), ...chunks]));
const record = (name: string, program: number, bank: number) => {
  const r = Buffer.alloc(38);
  r.write(name, 0, "latin1");
  r.writeUInt16LE(program, 20);
  r.writeUInt16LE(bank, 22);
  return r;
};

const phdr = Buffer.concat([record("Room Kit", 8, 128), record("Warm Pad", 89, 0), record("Grand Piano", 0, 0), record("EOP", 0, 0)]);
const file = chunk("RIFF", Buffer.concat([Buffer.from("sfbk"), list("INFO", chunk("ifil", Buffer.alloc(4))), list("sdta", chunk("smpl", Buffer.alloc(11))), list("pdta", chunk("phdr", phdr))]));
const dir = mkdtempSync(join(tmpdir(), "sf-"));
writeFileSync(join(dir, "Mes Cordes.SF2"), file);
writeFileSync(join(dir, "notes.txt"), "x");
const unpadded = chunk("RIFF", Buffer.concat([Buffer.from("sfbk"), chunk("LIST", Buffer.concat([Buffer.from("sdtasmpl"), Buffer.from(new Uint32Array([11]).buffer), Buffer.alloc(11)])).subarray(0, -1), list("pdta", chunk("phdr", phdr))]));
writeFileSync(join(dir, "sans-bourrage.sf3"), unpadded);

const expected = [
  { bank: 0, program: 0, name: "Grand Piano" },
  { bank: 0, program: 89, name: "Warm Pad" },
  { bank: 128, program: 8, name: "Room Kit" },
];
assert.deepEqual(parsePresets(phdr), expected);
assert.deepEqual(presetsOf(join(dir, "Mes Cordes.SF2")), expected);
assert.deepEqual(presetsOf(join(dir, "sans-bourrage.sf3")), expected);
assert.deepEqual(
  soundfonts(dir).filter((s) => s.origin === "ajoutée"),
  [
    { name: "mes cordes", file: join(dir, "Mes Cordes.SF2"), origin: "ajoutée" },
    { name: "sans-bourrage", file: join(dir, "sans-bourrage.sf3"), origin: "ajoutée" },
  ],
);
console.log("sounds.check ok");
