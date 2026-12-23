// Self-check: every challenge starts failed, and a correct solution passes.
// Run: npx esbuild src/screens/consoleChallenges.check.ts --bundle --platform=node | node
import { CHALLENGES, INITIAL_MIX } from "./consoleChallenges";
import type { MixState } from "../audio/Mixer";
import { headroomDb, pairPans, samplesPerTrack, trackName } from "../audio/userTracks";

const strip = (m: MixState, i: number, patch: object) => ({
  ...m,
  channels: m.channels.map((c, j) => (j === i ? { ...c, strip: { ...c.strip, ...patch } } : c)),
});
const SOLUTIONS: Record<string, (m: MixState) => MixState> = {
  "gain-staging": (m) => strip(m, 0, { trimDb: 0 }),
  "hpf-keys": (m) => strip(m, 4, { hpf: { on: true, freqHz: 120 } }),
  "kick-gate": (m) => strip(m, 0, { gate: { ...m.channels[0].strip.gate, thresholdDb: -30, attackSec: 0.001, releaseSec: 0.1 } }),
  "snare-comp": (m) => strip(m, 1, { comp: { ...m.channels[1].strip.comp, thresholdDb: -20, ratio: 4, attackSec: 0.01, releaseSec: 0.15 } }),
  "kick-eq": (m) =>
    strip(m, 0, { eq: { on: true, bands: m.channels[0].strip.eq.bands.map((b, i) => (i === 0 ? { ...b, gainDb: 4 } : i === 1 ? { ...b, gainDb: -6 } : b)) } }),
  "lead-presence": (m) =>
    strip(m, 4, { eq: { on: true, bands: m.channels[4].strip.eq.bands.map((b, i) => (i === 2 ? { ...b, gainDb: -4, freqHz: 3000 } : b)) } }),
  "geq-feedback": (m) => strip(m, 5, { geq: { on: true, gainsDb: m.channels[5].strip.geq.gainsDb.map((g, i) => (i === 21 ? -9 : i === 20 ? -2 : g)) } }),
  "snare-gate-hold": (m) => strip(m, 1, { gate: { ...m.channels[1].strip.gate, holdSec: 0.1, releaseSec: 0.1 } }),
  "bass-comp": (m) =>
    strip(m, 3, { comp: { ...m.channels[3].strip.comp, on: true, thresholdDb: -20, ratio: 4, attackSec: 0.02, releaseSec: 0.15, makeupDb: 5 } }),
  "bass-limiter": (m) => strip(m, 3, { limiter: { on: true, ceilingDb: -4 } }),
  "stereo-image": (m) => ({
    ...m,
    channels: m.channels.map((c, i) => ({ ...c, strip: { ...c.strip, pan: [0, 0, 0.3, 0, -0.3, 0.3][i] } })),
  }),
  "group-mute": (m) => ({ ...m, groups: m.groups.map((g, i) => (i === 0 ? { ...g, mute: true } : g)) }),
  "drum-group": (m) => ({ ...m, channels: m.channels.map((c, i) => ({ ...c, route: i < 3 ? "g1" : "lr" })) }),
  "dca-band": (m) => ({
    ...m,
    channels: m.channels.map((c, i) => ({ ...c, dcas: c.dcas.map((d, k) => (k === 2 ? i >= 3 : d)) })),
    dcas: m.dcas.map((d, k) => (k === 2 ? { ...d, faderDb: -6 } : d)),
  }),
  "lead-reverb": (m) => ({ ...m, channels: m.channels.map((c, i) => (i === 5 ? { ...c, sends: [-12, ...c.sends.slice(1)] } : c)) }),
  "main-glue": (m) => ({ ...m, main: { ...m.main, strip: { ...m.main.strip, comp: { ...m.main.strip.comp, on: true, ratio: 2, attackSec: 0.03, thresholdDb: -18 } } } }),
  "bass-opto": (m) => strip(m, 3, { comp: { ...m.channels[3].strip.comp, on: true, model: "opto", ratio: 3, thresholdDb: -20 } }),
  "no-sound": (m) => ({
    ...m,
    channels: m.channels.map((c) => ({ ...c, solo: false, mute: false })),
    dcas: m.dcas.map((d) => ({ ...d, mute: false })),
    groups: m.groups.map((g) => ({ ...g, faderDb: 0 })),
  }),
};

for (const c of CHALLENGES) {
  const start = c.setup(INITIAL_MIX);
  const failing = c.criteria.filter((k) => !k.ok(start)).length;
  if (failing === 0) throw new Error(`${c.id}: already solved at start`);
  const solved = SOLUTIONS[c.id](start);
  const bad = c.criteria.filter((k) => !k.ok(solved)).map((k) => k.label);
  if (bad.length) throw new Error(`${c.id}: solution fails ${bad.join(" / ")}`);
  console.log(`ok ${c.id} (${failing}/${c.criteria.length} failing at start)`);
}

// The user's own multitrack: names from file names, memory shared between tracks.
const names = ["03_SnareTop.wav", "12 - Lead_Vox.wav", "808.wav", "07.wav"].map(trackName).join("|");
if (names !== "SnareTop|Lead Vox|808|07") throw new Error(`trackName: ${names}`);
if (samplesPerTrack(10) !== 13e6) throw new Error("samplesPerTrack");
if (pairPans(["OH L", "OH R", "GtrLeft", "GtrRight", "Vocal", "SnareL"]).join() !== "-1,1,-1,1,0,0") throw new Error("pairPans");
// Two full-scale centred mono tracks sum to +3 dB per side: Main must come down by at least that.
const loud = { data: [new Float32Array([1, -1])], pan: 0 };
if (headroomDb([loud, loud], 2) !== -5) throw new Error(`headroom ${headroomDb([loud, loud], 2)}`);
if (headroomDb([{ data: [new Float32Array([0.5])], pan: 0 }], 1) !== 0) throw new Error("headroom: quiet mix untouched");
console.log("ok user tracks");
