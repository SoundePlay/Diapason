import { withMotif } from "../../../audio/drumGrid";
import { applyChange, MAX_TRACKS, snapshot, withKnownSounds } from "./song";
import type { StudioChoices } from "./useChoices";

const assert = (ok: boolean, what: string) => {
  if (!ok) throw new Error(what);
};

const instrument = { soundfont: "gm", bank: 0, program: 0 };
const fonts = [{ name: "gm", presets: [{ bank: 0, program: 33, name: "Bass" }, { bank: 128, program: 25, name: "TR-808" }] }];
const start: StudioChoices = {
  pattern: { bars: 1, rows: withMotif("Rock") },
  kit: { soundfont: "gm", bank: 128, program: 0 },
  melody: { instrument, volume: 1, muted: false },
  tracks: [],
};

const drums = applyChange(start, { kind: "drums", kit: 25, parts: { kick: { pattern: "x...", tune: -2 } } }, fonts);
assert(drums.kit.program === 25 && drums.pattern.rows[0].tune === -2, "kit and tune");
assert(drums.pattern.rows[0].steps.filter(Boolean).length === 8, "short line repeats");
assert(drums.pattern.rows[1] === start.pattern.rows[1], "other parts stay");
assert(applyChange(start, { kind: "drums", kit: 99 }, fonts).kit.program === 0, "unknown kit ignored");

const bass = { kind: "instrument" as const, id: 1, program: 33, bars: 2, volume: 1, notes: [{ midi: 36, step: 0, steps: 4, velocity: 90 }] };
const added = applyChange(start, bass, fonts);
assert(added.tracks.length === 1 && added.tracks[0].instrument.soundfont === "gm", "instrument added");
assert(applyChange(added, { ...bass, bars: 4 }, fonts).tracks[0].bars === 4, "same id replaces");
assert(applyChange({ ...added, tracks: [{ ...added.tracks[0], tune: 12 }] }, bass, fonts).tracks[0].tune === 12, "tune kept");
assert(applyChange(added, { kind: "removeInstrument", id: 1 }, fonts).tracks.length === 0, "removed");
let full = start;
for (let id = 1; id <= MAX_TRACKS + 1; id++) full = applyChange(full, { ...bass, id }, fonts);
assert(full.tracks.length === MAX_TRACKS, "track limit");

const seen = snapshot({ choices: added, score: [{ midi: 60, step: 20, steps: 2, velocity: 80.6 }], from: 16, bars: 2, bpm: 96, key: "Do majeur", fonts });
assert(seen.melody[0].step === 4 && seen.melody[0].velocity === 81, "melody from the first bar");
assert(seen.drums.parts.kick.pattern === "x.......x.x.....", "drum line");
assert(seen.instruments[0].sound === "Bass", "sound name");

assert(withKnownSounds(added, fonts) === added, "known sounds untouched");
const gone = { soundfont: "gone", bank: 0, program: 33 };
const healed = withKnownSounds({ ...added, kit: { ...gone, bank: 128, program: 7 }, melody: { ...added.melody, instrument: gone } }, fonts);
assert(healed.kit.soundfont === "gm" && healed.kit.program === 0, "kit of a removed bank");
assert(healed.melody.instrument.soundfont === "gm" && healed.melody.instrument.program === 33, "sound of a removed bank");
assert(healed.tracks[0] === added.tracks[0], "other tracks stay");

const sung = applyChange(start, { kind: "lyrics", lines: ["La nuit"] }, fonts);
const heard = snapshot({ choices: sung, score: [{ midi: 60, step: 16, steps: 2, velocity: 80 }], from: 16, bars: 1, bpm: 96, key: "Do majeur", fonts });
assert(heard.phrases[0].step === 0 && heard.phrases[0].notes === 1 && heard.phrases[0].lyrics === "La nuit", "lyrics by phrase");

console.log("song.check ok");
