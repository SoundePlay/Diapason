import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import type { Change } from "../../frontend/src/audio/change";

const SPOKEN_END = /[aiyueEoO@§5129°]$/;
const MUTE_END = /(e|es|ent)$/;
const VOWEL_START = /^[aàâäeéèêëiîïoôöuùûüyœæh]/;
const VOWELS = /[aàâäeéèêëiîïoôöuùûüyœæ]+/g;
const RHYMES_PER_LENGTH = 12;
const LONGEST_RHYME = 4;

interface Word {
  word: string;
  phon: string;
  syllables: number;
}

let loaded: Map<string, Word> | null = null;

function words() {
  if (!loaded) {
    const text = gunzipSync(readFileSync(process.env.STUDIO_WORDS ?? "/app/mots.tsv.gz")).toString();
    loaded = new Map(text.split("\n").map((line) => line.split("\t")).map(([word, phon, syllables]) => [word, { word, phon, syllables: Number(syllables) }]));
  }
  return loaded;
}

const clean = (text: string) => text.toLowerCase().replace(/’/g, "'");

function tokens(line: string) {
  return (clean(line).match(/[\p{L}'-]+/gu) ?? []).flatMap((token) => {
    const whole = token.replace(/^[-']+|[-']+$/g, "");
    if (words().has(whole)) return [whole];
    return whole
      .split("-")
      .map((part) => (words().has(part) ? part : part.slice(part.lastIndexOf("'") + 1)))
      .filter(Boolean);
  });
}

function sung(word: string, next: string | undefined) {
  const known = words().get(word);
  const mute = MUTE_END.test(word) && (known ? !SPOKEN_END.test(known.phon) : word.length > 2);
  const spoken = known ? known.syllables : (word.match(VOWELS)?.length ?? 0) - (mute ? 1 : 0);
  const heard = mute && next !== undefined && !(word.endsWith("e") && VOWEL_START.test(next));
  return spoken + (heard ? 1 : 0);
}

export const countSyllables = (line: string) => tokens(line).reduce((sum, word, i, all) => sum + sung(word, all[i + 1]), 0);

function ending(phon: string) {
  let at = phon.length - 1;
  while (at > 0 && !SPOKEN_END.test(phon[at])) at--;
  return phon.slice(at === phon.length - 1 ? Math.max(0, at - 1) : at);
}

export function rhymes(text: string) {
  const target = words().get(clean(text).trim());
  if (!target) return [];
  const sound = ending(target.phon);
  const found = Array.from({ length: LONGEST_RHYME }, (_, i) => ({ syllables: i + 1, words: [] as string[] }));
  for (const { word, phon, syllables } of words().values()) {
    const group = found[syllables - 1];
    if (group && group.words.length < RHYMES_PER_LENGTH && word !== target.word && word.length > 1 && phon.endsWith(sound)) group.words.push(word);
  }
  return found.filter((group) => group.words.length);
}

export function applied(change: Change, song: Record<string, unknown>) {
  if (change.kind !== "lyrics" || !Array.isArray(song.phrases)) return "Appliqué.";
  const phrases = song.phrases as { notes: number }[];
  const wrong = change.lines.flatMap((line, i) => {
    const count = countSyllables(line);
    return phrases[i] && line.trim() && count !== phrases[i].notes ? [`phrase ${i + 1} : ${count} syllabes pour ${phrases[i].notes} notes`] : [];
  });
  return wrong.length ? `Appliqué, mais le compte n'y est pas (${wrong.join(" ; ")}). Corrige ces phrases.` : "Appliqué.";
}
