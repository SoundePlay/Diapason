export interface Rhymes {
  syllables: number;
  words: string[];
}

async function read<T>(response: Response) {
  if (!response.ok) throw new Error(await response.text());
  return (await response.json()) as T;
}

export const countSyllables = async (lines: string[]) =>
  read<number[]>(await fetch("/api/lyrics", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ lines }) }));

export const rhymesOf = async (word: string) => read<Rhymes[]>(await fetch(`/api/rhymes?word=${encodeURIComponent(word)}`));
