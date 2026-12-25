export const STEPS_PER_BAR = 16;
export const halfTones = (semitones: number) => `${semitones > 0 ? "+" : ""}${semitones} ½ ton`;
export const MAX_BARS = 2;
const HIT_STEPS = 16;

type Sound = readonly [key: number, name: string];

export const PARTS: readonly { name: string; sounds: readonly [Sound, ...Sound[]] }[] = [
  { name: "Grosse caisse", sounds: [[36, "Grosse caisse 1"], [35, "Grosse caisse 2"]] },
  { name: "Caisse claire", sounds: [[38, "Acoustique"], [40, "Électrique"], [37, "Sur le cercle"]] },
  { name: "Charley fermé", sounds: [[42, "Fermé"], [44, "Au pied"]] },
  { name: "Charley ouvert", sounds: [[46, "Ouvert"]] },
  { name: "Clap", sounds: [[39, "Clap"]] },
  { name: "Tom", sounds: [[45, "Médium"], [41, "Basse"], [48, "Aigu"]] },
  { name: "Cymbale", sounds: [[49, "Crash"], [51, "Ride"], [53, "Cloche de ride"]] },
];

export interface DrumRow {
  key: number;
  tune: number;
  volume: number;
  muted: boolean;
  steps: boolean[];
}

export interface DrumPattern {
  bars: number;
  rows: DrumRow[];
}

const MOTIFS = {
  Rock: ["x.......x.x.....", "....x.......x...", "x.x.x.x.x.x.x.x."],
  "Hip-hop": ["x......x..x.....", "....x.......x...", "x.x.x.x.x.x.x.x."],
  House: ["x...x...x...x...", "", "", "..x...x...x...x.", "....x.......x..."],
  Vide: [],
} satisfies Record<string, string[]>;

export type Motif = keyof typeof MOTIFS;
export const MOTIF_NAMES = Object.keys(MOTIFS) as Motif[];

export function withMotif(motif: Motif, rows?: DrumRow[]): DrumRow[] {
  const lines: string[] = MOTIFS[motif];
  return PARTS.map((part, i) => ({
    ...(rows?.[i] ?? { key: part.sounds[0][0], tune: 0, volume: 1, muted: false }),
    steps: Array.from({ length: MAX_BARS * STEPS_PER_BAR }, (_, step) => lines[i]?.[step % STEPS_PER_BAR] === "x"),
  }));
}

export const hitNote = (key: number) => ({ pitch: key, step: 0, steps: HIT_STEPS, velocity: 100 });

export const loopSteps = ({ bars }: DrumPattern) => bars * STEPS_PER_BAR;

export const hitSteps = (row: DrumRow, pattern: DrumPattern, total: number) =>
  row.muted ? [] : Array.from({ length: Math.max(0, total) }, (_, step) => step).filter((step) => row.steps[step % loopSteps(pattern)]);
