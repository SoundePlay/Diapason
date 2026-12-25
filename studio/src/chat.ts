import { z } from "zod";
import type { ChatEvent } from "../../frontend/src/audio/change";
import { accessToken, chatgpt } from "./chatgpt";
import { claude, claudeReason, MODELS } from "./claude";
import { readKey } from "./key";
import { Refused } from "./refused";

const asked = z.object({
  history: z.array(z.record(z.string(), z.unknown())).max(400),
  song: z.record(z.string(), z.unknown()),
  text: z.string().trim().min(1).max(4000),
});

export const chatRequest = z.discriminatedUnion("provider", [
  asked.extend({ provider: z.literal("claude"), model: z.enum(MODELS.map((m) => m.id)) }),
  asked.extend({ provider: z.literal("chatgpt"), model: z.string().regex(/^[\w.:-]{1,100}$/) }),
]);

export async function prepare(wanted: z.infer<typeof chatRequest>) {
  if (wanted.provider === "chatgpt") {
    await accessToken();
    return (emit: (event: ChatEvent) => void, signal: AbortSignal) => chatgpt(wanted, emit, signal);
  }
  const key = readKey();
  if (!key) throw new Refused(401, "Connecte d'abord ta clé Claude.");
  return (emit: (event: ChatEvent) => void, signal: AbortSignal) => claude(key, wanted, emit, signal);
}

export const reason = (error: unknown) => (error instanceof Refused ? error.message : claudeReason(error));
