import { z } from "zod";
import type { Change } from "../../frontend/src/audio/change";

export const MAX_TURNS = 8;
export const CUT = "La réponse s'est arrêtée avant la fin. Demande quelque chose de plus petit.";

export const prompt = (song: object, text: string) => [`Morceau actuel :\n${JSON.stringify(song)}`, text];

const notes = z
  .array(
    z.object({
      step: z.number().int().min(0).max(4095),
      steps: z.number().int().min(1).max(64),
      midi: z.number().int().min(0).max(127),
      velocity: z.number().int().min(1).max(127).default(100),
    }),
  )
  .max(2000);

const id = z.number().int().min(1).max(99);

const line = z.object({
  pattern: z.string().regex(/^[x.]{1,32}$/),
  tune: z.number().int().min(-12).max(12).optional().describe("Semitones"),
  volume: z.number().min(0).max(1.5).optional(),
});

const tool = <S extends z.ZodObject>(name: string, description: string, schema: S, change: (input: z.output<S>) => Change) => ({
  name,
  description,
  schema,
  change: (input: unknown) => change(schema.parse(input)),
});

export const TOOLS = [
  tool(
    "set_drums",
    "Change the drum pattern and kit. Only the parts given are changed.",
    z.object({
      bars: z.union([z.literal(1), z.literal(2)]).optional(),
      kit: z.number().int().min(0).max(127).optional().describe("Program number of a kit listed in kits_available"),
      parts: z.object({ kick: line, snare: line, closedHat: line, openHat: line, clap: line, tom: line, cymbal: line }).partial().optional(),
    }),
    (input) => ({ kind: "drums", ...input }),
  ),
  tool(
    "set_instrument",
    "Create or replace one instrument and its looping pattern.",
    z.object({
      id,
      program: z.number().int().min(0).max(127).describe("General MIDI program"),
      bars: z.union([z.literal(1), z.literal(2), z.literal(4)]),
      volume: z.number().min(0).max(1.5).default(1),
      notes,
    }),
    (input) => ({ kind: "instrument", ...input }),
  ),
  tool("remove_instrument", "Delete one instrument.", z.object({ id }), (input) => ({ kind: "removeInstrument", ...input })),
  tool("set_melody", "Replace the whole melody. Only when the user asks to change the melody.", z.object({ notes }), (input) => ({ kind: "melody", ...input })),
  tool(
    "set_lyrics",
    "Replace the lyrics: one line per phrase, in order, with as many sung syllables as the phrase has notes. Only when the user asks for lyrics.",
    z.object({ lines: z.array(z.string().max(200)).max(200) }),
    (input) => ({ kind: "lyrics", ...input }),
  ),
];
