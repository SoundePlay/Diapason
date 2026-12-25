import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const [head, ...rows] = readFileSync(process.argv[2], "utf8").trimEnd().split(/\r?\n/).map((line) => line.split("\t"));
const column = (name) => head.indexOf(name);
const [ortho, phon, count, books, films] = ["ortho", "phon", "nbsyll", "freqlivres", "freqfilms2"].map(column);

const words = new Map();
for (const row of rows) {
  const word = row[ortho];
  if (!/^[\p{L}'-]+$/u.test(word)) continue;
  const frequency = Number(row[books]) + Number(row[films]);
  const known = words.get(word);
  if (!known) words.set(word, { phon: row[phon], count: row[count], best: frequency, total: frequency });
  else {
    if (frequency > known.best) Object.assign(known, { phon: row[phon], count: row[count], best: frequency });
    known.total += frequency;
  }
}

const sorted = [...words].sort(([a, one], [b, two]) => two.total - one.total || a.localeCompare(b, "fr"));
writeFileSync(new URL("mots.tsv.gz", import.meta.url), gzipSync(sorted.map(([word, w]) => `${word}\t${w.phon}\t${w.count}`).join("\n"), { level: 9 }));
console.log(sorted.length, "mots");
