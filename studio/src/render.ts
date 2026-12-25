import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { keyName, PITCH_NAMES, type Mode } from "../../frontend/src/audio/hum/key";
import { toMidiFile, type Part } from "../../frontend/src/audio/hum/midi";
import { stepSeconds } from "../../frontend/src/audio/hum/rhythm";
import { inWork, run, slug, WORK } from "./files";
import type { Soundfont } from "./sounds";

export interface Note {
  pitch: number;
  step: number;
  steps: number;
  velocity: number;
}

export interface Track {
  name: string;
  soundfont: string;
  bank: number;
  program: number;
  drums: boolean;
  volume?: number;
  pan?: number;
  notes: Note[];
}

export interface Song {
  name: string;
  bpm: number;
  key: string;
  tracks: Track[];
  voice?: { file: string; startSeconds: number };
}

const RATE = 48000;
const TAIL_SECONDS = 2;
const DRUMS = 9;
const GAIN = "0.5";
const MELODIC = Array.from({ length: 16 }, (_, c) => c).filter((c) => c !== DRUMS);

export const KEY_NAMES = (["major", "minor"] as Mode[]).flatMap((mode) => PITCH_NAMES.map((_, tonic) => keyName(tonic, mode)));

function keyOf(name: string) {
  const index = KEY_NAMES.indexOf(name);
  return { tonic: index % 12, mode: (index < 12 ? "major" : "minor") as Mode };
}

function parts(tracks: Track[]): Part[] {
  let next = 0;
  return tracks.map((t) => {
    const channel = t.drums ? DRUMS : MELODIC[next++];
    return {
      notes: t.notes.map((n) => ({ midi: n.pitch, step: n.step, steps: n.steps, velocity: n.velocity })),
      channel,
      bank: t.drums ? undefined : t.bank,
      program: t.program,
      volume: t.volume,
      pan: t.pan === undefined ? undefined : Math.round(64 + 63 * t.pan),
    };
  });
}

const pcm = ["-ar", String(RATE), "-ac", "2", "-c:a", "pcm_s16le"];

async function stem(soundfont: string, midi: Uint8Array, seconds: number, out: string, scratch: string) {
  const mid = join(scratch, "part.mid");
  const raw = join(scratch, "part.wav");
  writeFileSync(mid, midi);
  await run("fluidsynth", ["-ni", "-q", "-g", GAIN, "-r", String(RATE), "-F", raw, soundfont, mid]);
  await run("ffmpeg", ["-loglevel", "error", "-y", "-i", raw, "-af", "apad", "-t", String(seconds), ...pcm, out]);
}

const length = (tracks: Track[], bpm: number) => {
  const end = Math.max(0, ...tracks.flatMap((t) => t.notes.map((n) => n.step + n.steps)));
  return Math.round((end * stepSeconds(bpm) + TAIL_SECONDS) * 1000) / 1000;
};

export async function trackWav(track: Track, bpm: number, soundfont: string) {
  const scratch = mkdtempSync(join(tmpdir(), "studio-"));
  try {
    const out = join(scratch, "stem.wav");
    await stem(soundfont, toMidiFile(parts([track]), bpm, keyOf(KEY_NAMES[0])), length([track], bpm), out, scratch);
    return readFileSync(out);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

async function voiceStem({ file, startSeconds }: NonNullable<Song["voice"]>, seconds: number, out: string) {
  const shift = startSeconds >= 0 ? `atrim=start=${startSeconds},asetpts=PTS-STARTPTS` : `adelay=${Math.round(-startSeconds * 1000)}:all=1`;
  await run("ffmpeg", ["-loglevel", "error", "-y", "-i", inWork(file), "-af", `${shift},apad`, "-t", String(seconds), ...pcm, out]);
}

async function mixdown(stems: string[], out: string) {
  const inputs = stems.flatMap((s) => ["-i", s]);
  await run("ffmpeg", ["-loglevel", "error", "-y", ...inputs, "-filter_complex", `amix=inputs=${stems.length}:normalize=0,alimiter=limit=0.9`, ...pcm, out]);
}

export async function renderSong(song: Song, fonts: Soundfont[]) {
  const fontOf = (name: string) => {
    const font = fonts.find((f) => f.name === name);
    if (!font) throw new Error(`Banque « ${name} » inconnue. Disponibles : ${fonts.map((f) => f.name).join(", ")}.`);
    return font.file;
  };
  if (song.tracks.filter((t) => !t.drums).length > MELODIC.length) throw new Error(`${MELODIC.length} pistes mélodiques au plus.`);
  const files = song.tracks.map((t) => fontOf(t.soundfont));
  const key = keyOf(song.key);
  const seconds = length(song.tracks, song.bpm);
  const folder = join(WORK, "projets", slug(song.name));
  mkdirSync(folder, { recursive: true });
  const all = parts(song.tracks);
  writeFileSync(join(folder, "morceau.mid"), toMidiFile(all, song.bpm, key));
  const scratch = mkdtempSync(join(tmpdir(), "studio-"));
  try {
    const stems: string[] = [];
    for (const [i, part] of all.entries()) {
      const out = join(folder, `${String(i + 1).padStart(2, "0")}-${slug(song.tracks[i].name)}.wav`);
      await stem(files[i], toMidiFile([part], song.bpm, key), seconds, out, scratch);
      stems.push(out);
    }
    if (song.voice) {
      const out = join(folder, `${String(stems.length + 1).padStart(2, "0")}-voix.wav`);
      await voiceStem(song.voice, seconds, out);
      stems.push(out);
    }
    const mix = join(folder, "mix.wav");
    if (stems.length) await mixdown(stems, mix);
    const shown = (path: string) => relative(WORK, path);
    return { folder: shown(folder), seconds, midi: shown(join(folder, "morceau.mid")), mix: stems.length ? shown(mix) : null, stems: stems.map(shown) };
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

