import type { FxParams, FxType } from "../../../audio/fx/types";
import { DEFAULT_STRIP, type DynBandState, type MultiState, type StripState } from "../../../audio/strip/state";

export type Preset = { name: string } & ({ type: FxType; params?: Partial<FxParams> } | { insert: Pick<StripState, "deq"> | Pick<StripState, "multi"> });

const fx = (name: string, type: FxType, params?: Partial<FxParams>): Preset => ({ name, type, params });

type Band = [freqHz: number, q: number, thresholdDb: number, rangeDb: number];

const dynamicEq = (name: string, ...used: Band[]): Preset => ({
  name,
  insert: {
    deq: {
      on: true,
      bands: DEFAULT_STRIP.deq.bands.map((band, i): DynBandState => {
        const set = used[i];
        return set ? { on: true, freqHz: set[0], q: set[1], thresholdDb: set[2], rangeDb: set[3] } : { ...band, on: false };
      }),
    },
  },
});

const multiband = (name: string, four: boolean, values: Partial<MultiState>): Preset => ({
  name,
  insert: { multi: { ...DEFAULT_STRIP.multi, on: true, four, ...values } },
});

export const FX_LIBRARY: { category: string; presets: Preset[] }[] = [
  {
    category: "Reverbs",
    presets: [
      fx("Hall", "hall"),
      fx("Grande salle", "hall", { decaySec: 3.8, preDelayMs: 45, dampHz: 5000 }),
      fx("Plate voix", "plate", { decaySec: 1.8, preDelayMs: 25 }),
      fx("Plate caisse claire", "plate", { decaySec: 1.1, preDelayMs: 0 }),
      fx("Room", "room"),
      fx("Petite pièce", "room", { decaySec: 0.4, preDelayMs: 0, dampHz: 4000 }),
    ],
  },
  {
    category: "Delays",
    presets: [
      fx("Delay", "delay"),
      fx("Slapback", "delay", { timeMs: 110, feedback: 0.05, dampHz: 6000 }),
      fx("Delay long", "delay", { timeMs: 900, feedback: 0.45, dampHz: 3500 }),
      fx("Ping-pong", "pingpong"),
    ],
  },
  {
    category: "Modulateurs",
    presets: [
      fx("Chorus", "chorus"),
      fx("Chorus large", "chorus", { rateHz: 0.35, depth: 0.8 }),
      fx("Flanger", "flanger"),
      fx("Phaser", "phaser"),
    ],
  },
  {
    category: "Gated Verb",
    presets: [fx("Gated 80", "gated"), fx("Gated court", "gated", { decaySec: 0.2 }), fx("Gated long", "gated", { decaySec: 0.6, preDelayMs: 15 })],
  },
  {
    category: "Sub Harmonics",
    presets: [fx("Sub léger", "sub", { depth: 0.3 }), fx("Sub moyen", "sub"), fx("Sub fort", "sub", { depth: 0.8 })],
  },
  {
    category: "De-Esser",
    presets: [
      dynamicEq("DeEsser Hard", [6500, 2, -44, 12]),
      dynamicEq("DeEsser Female", [7500, 2.5, -36, 8]),
      dynamicEq("DeEsser Male", [5500, 2.5, -36, 8]),
      dynamicEq("DeEsser Medium", [6500, 2, -36, 6]),
    ],
  },
  {
    category: "Dynamic EQ",
    presets: [
      dynamicEq("Voix : boue et dureté", [300, 1.5, -30, 6], [3000, 2, -32, 6], [7000, 2, -36, 6], [120, 1.2, -24, 6]),
      dynamicEq("Basse : notes qui débordent", [90, 2, -20, 8], [200, 2, -26, 6]),
      dynamicEq("Guitare : agressivité", [2800, 1.8, -30, 8]),
    ],
  },
  {
    category: "Multi Band Comp 4",
    presets: [
      multiband("MB4 master doux", true, { lowHz: 120, midHz: 900, highHz: 6000, ratio: 2, lowThrDb: -22, midThrDb: -22, hmidThrDb: -24, highThrDb: -28 }),
      multiband("MB4 voix", true, { lowHz: 180, midHz: 1200, highHz: 5500, ratio: 3, lowThrDb: -28, midThrDb: -22, hmidThrDb: -28, highThrDb: -32 }),
    ],
  },
  {
    category: "Multi Band Comp 3",
    presets: [
      multiband("MB3 master doux", false, { ratio: 2, lowThrDb: -22, midThrDb: -22, highThrDb: -28 }),
      multiband("MB3 grave serré", false, { lowHz: 150, ratio: 4, lowThrDb: -30, midThrDb: -12, highThrDb: -12 }),
    ],
  },
  { category: "Empty Rack", presets: [fx("Rack vide", "empty")] },
];
