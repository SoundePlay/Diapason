// Self-check: every challenge starts failed, and a correct solution passes.
// Run: npx esbuild src/screens/consoleChallenges.check.ts --bundle --platform=node | node
import { CHALLENGES, INITIAL_MIX } from "./consoleChallenges";
import type { MixState } from "../audio/Mixer";

const strip = (m: MixState, i: number, patch: object) => ({
  ...m,
  channels: m.channels.map((c, j) => (j === i ? { ...c, strip: { ...c.strip, ...patch } } : c)),
});
const SOLUTIONS: Record<string, (m: MixState) => MixState> = {
  "gain-staging": (m) => strip(m, 0, { trimDb: 0 }),
  "hpf-keys": (m) => strip(m, 4, { hpf: { on: true, freqHz: 120 } }),
  "kick-gate": (m) => strip(m, 0, { gate: { ...m.channels[0].strip.gate, thresholdDb: -30, attackSec: 0.001, releaseSec: 0.1 } }),
  "snare-comp": (m) => strip(m, 1, { comp: { ...m.channels[1].strip.comp, thresholdDb: -20, ratio: 4, attackSec: 0.01, releaseSec: 0.15 } }),
  "drum-group": (m) => ({ ...m, channels: m.channels.map((c, i) => ({ ...c, route: i < 3 ? "g1" : "lr" })) }),
  "dca-band": (m) => ({
    ...m,
    channels: m.channels.map((c, i) => ({ ...c, dcas: c.dcas.map((d, k) => (k === 2 ? i >= 3 : d)) })),
    dcas: m.dcas.map((d, k) => (k === 2 ? { ...d, faderDb: -6 } : d)),
  }),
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
