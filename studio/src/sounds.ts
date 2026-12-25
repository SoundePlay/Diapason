import { closeSync, existsSync, openSync, readdirSync, readSync, statSync } from "node:fs";
import { basename, extname, join } from "node:path";

export interface Preset {
  bank: number;
  program: number;
  name: string;
}

export interface Soundfont {
  name: string;
  file: string;
  origin: "intégrée" | "ajoutée";
}

const BUILT_IN: [string, string][] = [
  ["fluidr3", "/usr/share/sounds/sf2/FluidR3_GM.sf2"],
  ["musescore", "/usr/share/sounds/sf3/MuseScore_General.sf3"],
  ["timgm6mb", "/usr/share/sounds/sf2/TimGM6mb.sf2"],
];
const RECORD = 38;
const EXTENSIONS = [".sf2", ".sf3"];

export function soundfonts(soundsDir: string): Soundfont[] {
  const added = existsSync(soundsDir)
    ? readdirSync(soundsDir)
        .filter((f) => EXTENSIONS.includes(extname(f).toLowerCase()))
        .map((f): Soundfont => ({ name: basename(f, extname(f)).toLowerCase(), file: join(soundsDir, f), origin: "ajoutée" }))
    : [];
  const builtIn = BUILT_IN.filter(([, file]) => existsSync(file)).map(([name, file]): Soundfont => ({ name, file, origin: "intégrée" }));
  return [...builtIn, ...added];
}

export function parsePresets(data: Buffer): Preset[] {
  const presets: Preset[] = [];
  for (let at = 0; at + 2 * RECORD <= data.length; at += RECORD) {
    const name = data.toString("latin1", at, at + 20).replace(/\0.*$/s, "").trim();
    presets.push({ program: data.readUInt16LE(at + 20), bank: data.readUInt16LE(at + 22), name });
  }
  return presets.sort((a, b) => a.bank - b.bank || a.program - b.program);
}

export function presetsOf(file: string): Preset[] {
  const fd = openSync(file, "r");
  const read = (at: number, length: number) => {
    const buffer = Buffer.alloc(length);
    readSync(fd, buffer, 0, length, at);
    return buffer;
  };
  try {
    const end = statSync(file).size;
    for (let at = 12; at + 12 <= end; ) {
      const head = read(at, 12);
      const size = head.readUInt32LE(4);
      if (head.toString("latin1", 0, 4) === "LIST" && head.toString("latin1", 8, 12) === "pdta") {
        for (let sub = at + 12; sub + 8 <= at + 8 + size; ) {
          const subHead = read(sub, 8);
          const subSize = subHead.readUInt32LE(4);
          if (subHead.toString("latin1", 0, 4) === "phdr") return parsePresets(read(sub + 8, Math.min(subSize, end - sub - 8)));
          sub += 8 + subSize + (subSize & 1);
        }
      }
      const plain = at + 8 + size;
      at = size & 1 && read(plain, 4).toString("latin1") === "LIST" ? plain : plain + (size & 1);
    }
    return [];
  } finally {
    closeSync(fd);
  }
}
