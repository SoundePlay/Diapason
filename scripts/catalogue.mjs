import { readdirSync, writeFileSync } from "node:fs";
import { join, posix, sep } from "node:path";

const root = process.argv[2];
if (!root) throw new Error("Usage : node scripts/catalogue.mjs <dossier des morceaux>");

const songs = new Map();
for (const file of readdirSync(root, { recursive: true }).map((f) => f.split(sep).join("/")).sort()) {
  const folder = posix.dirname(file);
  if (folder === "." || !/\.(wav|flac|opus|ogg|mp3|m4a)$/i.test(file)) continue;
  songs.set(folder, [...(songs.get(folder) ?? []), file]);
}
const catalogue = [...songs].map(([folder, tracks]) => ({ title: folder.replaceAll("/", " · "), tracks }));
writeFileSync(join(root, "catalogue.json"), JSON.stringify(catalogue, null, 1));
console.log(`${catalogue.length} morceaux écrits dans ${join(root, "catalogue.json")}`);
