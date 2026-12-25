import Anthropic from "@anthropic-ai/sdk";
import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { Change, ChatEvent } from "../../frontend/src/audio/change";
import skill from "./skill.md";

const NO_FALLBACK = "claude-haiku-5-5";

export const MODELS = [
  { id: "claude-opus-5-6", name: "Opus 5.6 · 4 $ / 20 $" },
  { id: "claude-sonnet-5-6", name: "Sonnet 5.6 · 2 $ / 10 $" },
  { id: NO_FALLBACK, name: "Haiku 5.5 · 0,10 $ / 0,50 $" },
] as const;

export const chatRequest = z.object({
  model: z.enum(MODELS.map((m) => m.id)),
  history: z.array(z.record(z.string(), z.unknown())).max(400),
  song: z.record(z.string(), z.unknown()),
  text: z.string().trim().min(1).max(4000),
});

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

export function tools(emit: (event: ChatEvent) => void) {
  const apply = (change: Change) => {
    emit({ type: "change", change });
    return "Appliqué.";
  };
  return [
    betaZodTool({
      name: "set_drums",
      description: "Change the drum pattern and kit. Only the parts given are changed.",
      eager_input_streaming: true,
      inputSchema: z.object({
        bars: z.union([z.literal(1), z.literal(2)]).optional(),
        kit: z.number().int().min(0).max(127).optional().describe("Program number of a kit listed in kits_available"),
        parts: z.object({ kick: line, snare: line, closedHat: line, openHat: line, clap: line, tom: line, cymbal: line }).partial().optional(),
      }),
      run: (input) => apply({ kind: "drums", ...input }),
    }),
    betaZodTool({
      name: "set_instrument",
      description: "Create or replace one instrument and its looping pattern.",
      eager_input_streaming: true,
      inputSchema: z.object({
        id,
        program: z.number().int().min(0).max(127).describe("General MIDI program"),
        bars: z.union([z.literal(1), z.literal(2), z.literal(4)]),
        volume: z.number().min(0).max(1.5).default(1),
        notes,
      }),
      run: (input) => apply({ kind: "instrument", ...input }),
    }),
    betaZodTool({
      name: "remove_instrument",
      description: "Delete one instrument.",
      inputSchema: z.object({ id }),
      run: (input) => apply({ kind: "removeInstrument", ...input }),
    }),
    betaZodTool({
      name: "set_melody",
      description: "Replace the whole melody. Only when the user asks to change the melody.",
      eager_input_streaming: true,
      inputSchema: z.object({ notes }),
      run: (input) => apply({ kind: "melody", ...input }),
    }),
  ];
}

export async function chat(apiKey: string, { model, history, song, text }: z.infer<typeof chatRequest>, emit: (event: ChatEvent) => void, signal: AbortSignal) {
  const client = new Anthropic({ apiKey });
  const asked: Anthropic.Beta.BetaMessageParam = {
    role: "user",
    content: [
      { type: "text", text: `Morceau actuel :\n${JSON.stringify(song)}` },
      { type: "text", text },
    ],
  };
  const runner = client.beta.messages.toolRunner(
    {
      model,
      max_tokens: 32_000,
      system: skill,
      messages: [...(history as unknown as Anthropic.Beta.BetaMessageParam[]), asked],
      tools: tools(emit),
      output_config: { effort: "medium" },
      cache_control: { type: "ephemeral" },
      ...(model !== NO_FALLBACK && { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" }),
      max_iterations: 8,
      stream: true,
      thread: false,
    },
    { signal },
  );
  let spoken = false;
  for await (const reply of runner) {
    let first = true;
    for await (const event of reply) {
      if (event.type !== "content_block_delta" || event.delta.type !== "text_delta") continue;
      emit({ type: "text", text: spoken && first ? `\n\n${event.delta.text}` : event.delta.text });
      spoken = true;
      first = false;
    }
  }
  const { stop_reason } = await runner.done();
  if (stop_reason === "end_turn") return emit({ type: "done", history: runner.params.messages });
  emit({ type: "error", message: stop_reason === "refusal" ? "Claude a refusé cette demande." : "La réponse s'est arrêtée avant la fin. Demande quelque chose de plus petit." });
}

export function reason(error: unknown) {
  if (error instanceof Anthropic.AuthenticationError) return "Clé refusée par Anthropic.";
  if (error instanceof Anthropic.PermissionDeniedError) return "Cette clé n'a pas le droit de faire ça.";
  if (error instanceof Anthropic.RateLimitError) return "Trop de demandes à la fois : réessaie dans une minute.";
  if (error instanceof Anthropic.APIConnectionError) return "Impossible de joindre Anthropic. Vérifie ta connexion.";
  if (error instanceof Anthropic.APIError) return `Anthropic a répondu : ${error.message}`;
  return null;
}

export const checkKey = async (apiKey: string) => void (await new Anthropic({ apiKey }).models.list({ limit: 1 }));
