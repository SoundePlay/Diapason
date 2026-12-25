import { execFile } from "node:child_process";
import { resolve, sep } from "node:path";
import { promisify } from "node:util";

export const WORK = resolve(process.env.STUDIO_WORK ?? "/work");
export const run = promisify(execFile);

export function inWork(relative: string) {
  const path = resolve(WORK, relative);
  if (path !== WORK && !path.startsWith(WORK + sep)) throw new Error(`« ${relative} » sort du dossier partagé.`);
  return path;
}

export const slug = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "sans-nom";
