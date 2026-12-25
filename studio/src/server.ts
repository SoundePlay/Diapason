import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { inWork } from "./files";
import { analyzeHum } from "./hum";
import { KEY_NAMES, renderSong } from "./render";
import { presetsOf, soundfonts } from "./sounds";

const SOUNDS = inWork("sons");
const reply = (value: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(value) }] });
const failure = (error: unknown) => ({ isError: true, content: [{ type: "text" as const, text: error instanceof Error ? error.message : String(error) }] });
const guarded =
  <A>(work: (args: A) => Promise<unknown> | unknown) =>
  async (args: A) => {
    try {
      return reply(await work(args));
    } catch (error) {
      return failure(error);
    }
  };

const server = new McpServer({ name: "diapason-studio", version: "0.1.0" });

server.registerTool(
  "analyze_hum",
  {
    title: "Analyser un fredonnement",
    description:
      "Reads a hummed or sung recording from the shared folder and returns tempo (BPM), key (French name), tuning, bar count and the melody as notes on a grid of 4 steps per beat, starting at bar 0. voice.startSeconds is where step 0 falls in the recording: pass voice to render_song to add the recording as an aligned track.",
    inputSchema: { file: z.string().describe("Path inside the shared folder, e.g. idees/refrain.m4a") },
  },
  guarded(({ file }: { file: string }) => analyzeHum(file)),
);

server.registerTool(
  "list_soundfonts",
  {
    title: "Banques de sons",
    description: "Lists the soundfonts available: three built-in General MIDI banks and any .sf2/.sf3 the user dropped in the sons folder of the shared folder.",
    inputSchema: {},
  },
  guarded(() => soundfonts(SOUNDS).map((f) => ({ name: f.name, origin: f.origin, presets: presetsOf(f.file).length }))),
);

server.registerTool(
  "list_presets",
  {
    title: "Instruments disponibles",
    description:
      "Lists instruments (presets) with their bank and program numbers. Filter by soundfont, by a word in the name (piano, strings, kit…), or both. Bank 128 holds drum kits. Searching one word across all soundfonts shows the different sounds available for the same instrument.",
    inputSchema: {
      soundfont: z.string().optional(),
      search: z.string().optional(),
    },
  },
  guarded(({ soundfont, search }: { soundfont?: string; search?: string }) =>
    soundfonts(SOUNDS)
      .filter((f) => !soundfont || f.name === soundfont)
      .flatMap((f) => presetsOf(f.file).map((p) => ({ soundfont: f.name, ...p })))
      .filter((p) => !search || p.name.toLowerCase().includes(search.toLowerCase())),
  ),
);

const note = z.object({
  pitch: z.number().int().min(0).max(127).describe("MIDI note number; for drums, the General MIDI drum key (36 kick, 38 snare, 42 closed hi-hat…)"),
  step: z.number().int().min(0).max(100_000).describe("Start, in steps from the beginning (4 steps per beat, 16 per 4/4 bar)"),
  steps: z.number().int().min(1).max(1024),
  velocity: z.number().int().min(1).max(127),
});

const track = z.object({
  name: z.string().min(1).max(40),
  soundfont: z.string(),
  bank: z.number().int().min(0).max(128).default(0),
  program: z.number().int().min(0).max(127),
  drums: z.boolean().default(false).describe("True for a drum kit: bank 128 presets, played on the drum channel"),
  volume: z.number().int().min(0).max(127).optional(),
  pan: z.number().min(-1).max(1).optional(),
  notes: z.array(note).max(20_000),
});

server.registerTool(
  "render_song",
  {
    title: "Rendre le morceau",
    description:
      "Renders an arrangement into projets/<name>/ in the shared folder: one WAV per track (all the same length, ready for the Diapason console), mix.wav and morceau.mid. Split drums into several tracks (kick, snare, hi-hats) to give separate stems. Several tracks may use different soundfonts for variety.",
    inputSchema: {
      name: z.string().min(1).max(60),
      bpm: z.number().min(30).max(300),
      key: z.enum(KEY_NAMES as [string, ...string[]]).default("Do majeur"),
      tracks: z.array(track).min(1).max(32),
      voice: z.object({ file: z.string(), startSeconds: z.number() }).optional().describe("The analysed recording, from analyze_hum, added as an aligned track"),
    },
  },
  guarded((song: Parameters<typeof renderSong>[0]) => renderSong(song, soundfonts(SOUNDS))),
);

await server.connect(new StdioServerTransport());
