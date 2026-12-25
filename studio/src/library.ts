import { randomUUID } from "node:crypto";
import { closeSync, createWriteStream, mkdirSync, openSync, readdirSync, readFileSync, readSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { basename, extname, join } from "node:path";
import { pipeline } from "node:stream/promises";
import { slug } from "./files";
import { Refused } from "./refused";
import skill from "./skill.md";
import { presetsOf, soundfonts } from "./sounds";

export const MAX_SKILL = 20_000;
export const MAX_SKILLS = 8;
const MAX_SOUND = 2 * 1024 ** 3;

const stem = (file: string) => basename(file, extname(file));

function playable(file: string) {
  const fd = openSync(file, "r");
  const head = Buffer.alloc(12);
  readSync(fd, head, 0, 12, 0);
  closeSync(fd);
  try {
    return head.toString("latin1", 0, 4) === "RIFF" && head.toString("latin1", 8, 12) === "sfbk" && presetsOf(file).length > 0;
  } catch {
    return false;
  }
}

async function* capped(source: AsyncIterable<Buffer>) {
  let size = 0;
  for await (const chunk of source) {
    size += chunk.length;
    if (size > MAX_SOUND) throw new Refused(413, "Banque trop grosse (2 Go au maximum).");
    yield chunk;
  }
}

export async function addSoundfont(dir: string, fileName: string, body: AsyncIterable<Buffer>) {
  const extension = extname(fileName).toLowerCase();
  if (extension !== ".sf2" && extension !== ".sf3") throw new Refused(415, "Choisis une banque de sons .sf2 ou .sf3.");
  const name = slug(stem(fileName));
  if (soundfonts(dir).some((font) => font.name === name)) throw new Refused(409, `Une banque s'appelle déjà « ${name} ».`);
  mkdirSync(dir, { recursive: true });
  const part = join(dir, `${randomUUID()}.part`);
  try {
    await pipeline(body, capped, createWriteStream(part));
    if (!playable(part)) throw new Refused(415, "Ce fichier n'est pas une banque de sons lisible.");
    renameSync(part, join(dir, `${name}${extension}`));
  } finally {
    rmSync(part, { force: true });
  }
}

export function removeSoundfont(dir: string, name: string) {
  const font = soundfonts(dir).find((f) => f.name === name && f.origin === "ajoutée");
  if (!font) throw new Refused(404, "Banque de sons inconnue.");
  rmSync(font.file);
}

export function skills(dir: string) {
  try {
    return readdirSync(dir)
      .filter((file) => extname(file) === ".md")
      .map(stem)
      .sort();
  } catch {
    return [];
  }
}

export function addSkill(dir: string, fileName: string, text: string) {
  if (extname(fileName).toLowerCase() !== ".md") throw new Refused(415, "Un skill est un fichier .md.");
  if (!text.trim()) throw new Refused(400, "Ce skill est vide.");
  if (text.length > MAX_SKILL) throw new Refused(413, `Skill trop long : ${MAX_SKILL} caractères au maximum.`);
  const named = /^---\r?\n(?:(?!---).*\n)*?name:[ \t]*["']?([^"'\r\n]+)/.exec(text)?.[1];
  const name = slug(named ?? stem(fileName));
  const known = skills(dir);
  if (!known.includes(name) && known.length >= MAX_SKILLS) throw new Refused(409, `${MAX_SKILLS} skills au maximum : retires-en un.`);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${name}.md`), text);
}

export function removeSkill(dir: string, name: string) {
  if (!skills(dir).includes(name)) throw new Refused(404, "Skill inconnu.");
  rmSync(join(dir, `${name}.md`));
}

export function instructions(dir: string) {
  const added = skills(dir).map((name) => `\n## ${name}\n\n${readFileSync(join(dir, `${name}.md`), "utf8").slice(0, MAX_SKILL)}`);
  return added.length ? `${skill}\n\n# Skills ajoutés par la personne\n\nSuis-les quand ils s'appliquent, avec les seuls outils décrits plus haut.\n${added.join("\n")}` : skill;
}
