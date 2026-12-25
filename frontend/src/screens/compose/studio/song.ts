import { presetName, type Instrument, type StudioFont } from "../../../api/studio";
import { PART_IDS, type Change } from "../../../audio/change";
import { loopSteps } from "../../../audio/drumGrid";
import type { ScoreNote } from "../../../audio/hum/rhythm";
import { phrasesOf } from "../../../audio/phrases";
import type { StudioChoices, Voicing } from "./useChoices";

export const MAX_TRACKS = 8;
const DRUM_BANK = 128;

const kits = (fonts: StudioFont[], soundfont: string) => fonts.find((f) => f.name === soundfont)?.presets.filter((p) => p.bank === DRUM_BANK) ?? [];

const written = ({ midi, step, steps, velocity }: ScoreNote) => ({ step, steps, midi, velocity: Math.round(velocity) });

interface Heard {
  choices: StudioChoices;
  score: ScoreNote[];
  from: number;
  bars: number;
  bpm: number;
  key: string;
  fonts: StudioFont[];
}

export function snapshot({ choices: { pattern, kit, melody, tracks, lyrics }, score, from, bars, bpm, key, fonts }: Heard) {
  return {
    tempo_bpm: bpm,
    key,
    bars,
    melody_sound: presetName(fonts, melody.instrument),
    melody_tune: melody.tune ?? 0,
    melody: score.map((n) => written({ ...n, step: n.step - from })),
    phrases: phrasesOf(score).map((p, i) => ({ step: p.step - from, notes: p.notes, lyrics: lyrics?.[i] ?? "" })),
    drums: {
      bars: pattern.bars,
      kit: kit.program,
      kits_available: kits(fonts, kit.soundfont).map((k) => ({ program: k.program, name: k.name })),
      parts: Object.fromEntries(
        pattern.rows.map((row, i) => [
          PART_IDS[i],
          { pattern: row.steps.slice(0, loopSteps(pattern)).map((on) => (on ? "x" : ".")).join(""), tune: row.tune, volume: row.volume, muted: row.muted },
        ]),
      ),
    },
    instruments: tracks.map((t) => ({ id: t.id, program: t.instrument.program, sound: presetName(fonts, t.instrument), bars: t.bars, volume: t.volume, muted: t.muted, tune: t.tune ?? 0, notes: t.notes.map(written) })),
  };
}

export function withKnownSounds(choices: StudioChoices, fonts: StudioFont[]): StudioChoices {
  const known = ({ soundfont }: Instrument) => fonts.some((f) => f.name === soundfont);
  const { kit, melody, tracks } = choices;
  if (known(kit) && known(melody.instrument) && tracks.every((t) => known(t.instrument))) return choices;
  const soundfont = fonts[0].name;
  const voiced = <T extends Voicing>(voicing: T): T => {
    const { bank, program } = voicing.instrument;
    return known(voicing.instrument) ? voicing : { ...voicing, instrument: { soundfont, bank: 0, program: bank === 0 ? program : 0 } };
  };
  return { ...choices, kit: known(kit) ? kit : { soundfont, bank: DRUM_BANK, program: 0 }, melody: voiced(melody), tracks: tracks.map(voiced) };
}

export function applyChange(choices: StudioChoices, change: Exclude<Change, { kind: "melody" }>, fonts: StudioFont[]): StudioChoices {
  const { pattern, kit, melody, tracks } = choices;
  if (change.kind === "lyrics") return { ...choices, lyrics: change.lines };
  if (change.kind === "removeInstrument") return { ...choices, tracks: tracks.filter((t) => t.id !== change.id) };
  if (change.kind === "instrument") {
    const { id, program, bars, volume, notes } = change;
    const old = tracks.find((t) => t.id === id);
    if (!old && tracks.length >= MAX_TRACKS) return choices;
    const instrument = { soundfont: (old ?? melody).instrument.soundfont, bank: 0, program };
    const track = { id, instrument, bars, volume, notes, muted: false, tune: old?.tune };
    return { ...choices, tracks: old ? tracks.map((t) => (t === old ? track : t)) : [...tracks, track] };
  }
  const rows = pattern.rows.map((row, i) => {
    const line = change.parts?.[PART_IDS[i]];
    if (!line) return row;
    const steps = row.steps.map((_, step) => line.pattern[step % line.pattern.length] === "x");
    return { ...row, steps, muted: false, tune: line.tune ?? row.tune, volume: line.volume ?? row.volume };
  });
  const known = kits(fonts, kit.soundfont).some((k) => k.program === change.kit);
  return { ...choices, pattern: { bars: change.bars ?? pattern.bars, rows }, kit: known ? { ...kit, program: change.kit! } : kit };
}
