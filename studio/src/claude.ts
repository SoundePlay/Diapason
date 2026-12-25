import Anthropic from "@anthropic-ai/sdk";
import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { ChatEvent } from "../../frontend/src/audio/change";
import { CUT, MAX_TURNS, prompt, TOOLS } from "./arrange";
import { inWork } from "./files";
import { instructions } from "./library";
import { applied } from "./words";

const NO_FALLBACK = "claude-haiku-5-5";

export const MODELS = [
  { id: "claude-opus-5-6", name: "Opus 5.6 · 4 $ / 20 $" },
  { id: "claude-sonnet-5-6", name: "Sonnet 5.6 · 2 $ / 10 $" },
  { id: NO_FALLBACK, name: "Haiku 5.5 · 0,10 $ / 0,50 $" },
] as const;

export interface Ask {
  model: string;
  history: Record<string, unknown>[];
  song: Record<string, unknown>;
  text: string;
}

export async function claude(apiKey: string, { model, history, song, text }: Ask, emit: (event: ChatEvent) => void, signal: AbortSignal) {
  const client = new Anthropic({ apiKey });
  const asked: Anthropic.Beta.BetaMessageParam = { role: "user", content: prompt(song, text).map((part) => ({ type: "text", text: part })) };
  const runner = client.beta.messages.toolRunner(
    {
      model,
      max_tokens: 32_000,
      system: instructions(inWork("skills")),
      messages: [...(history as unknown as Anthropic.Beta.BetaMessageParam[]), asked],
      tools: TOOLS.map(({ name, description, schema, change }) =>
        betaZodTool({
          name,
          description,
          inputSchema: schema,
          eager_input_streaming: true,
          run: (input) => {
            const made = change(input);
            emit({ type: "change", change: made });
            return applied(made, song);
          },
        }),
      ),
      output_config: { effort: "medium" },
      cache_control: { type: "ephemeral" },
      ...(model !== NO_FALLBACK && { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" }),
      max_iterations: MAX_TURNS,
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
  emit({ type: "error", message: stop_reason === "refusal" ? "Claude a refusé cette demande." : CUT });
}

export function claudeReason(error: unknown) {
  if (error instanceof Anthropic.AuthenticationError) return "Clé refusée par Anthropic.";
  if (error instanceof Anthropic.PermissionDeniedError) return "Cette clé n'a pas le droit de faire ça.";
  if (error instanceof Anthropic.RateLimitError) return "Trop de demandes à la fois : réessaie dans une minute.";
  if (error instanceof Anthropic.APIConnectionError) return "Impossible de joindre Anthropic. Vérifie ta connexion.";
  if (error instanceof Anthropic.APIError) return `Anthropic a répondu : ${error.message}`;
  return null;
}

export const checkKey = async (apiKey: string) => void (await new Anthropic({ apiKey }).models.list({ limit: 1 }));
