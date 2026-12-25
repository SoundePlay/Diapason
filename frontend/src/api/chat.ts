import type { ChatEvent } from "../audio/change";

export interface ClaudeStatus {
  connected: boolean;
  models: { id: string; name: string }[];
}

export interface Question {
  model: string;
  history: unknown[];
  song: object;
  text: string;
}

const JSON_TYPE = { "content-type": "application/json" };

async function claude(method: string, body?: object) {
  const response = await fetch("/api/claude", { method, headers: body && JSON_TYPE, body: body && JSON.stringify(body) });
  if (!response.ok) throw new Error(await response.text());
  return (await response.json()) as ClaudeStatus;
}

export const claudeStatus = () => claude("GET");
export const connectClaude = (key: string) => claude("PUT", { key });
export const disconnectClaude = () => claude("DELETE");

export async function askClaude(question: Question, onEvent: (event: ChatEvent) => void, signal: AbortSignal) {
  const response = await fetch("/api/chat", { method: "POST", headers: JSON_TYPE, body: JSON.stringify(question), signal });
  if (!response.ok || !response.body) throw new Error(await response.text());
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = "";
  for (let read = await reader.read(); !read.done; read = await reader.read()) {
    const lines = (pending + read.value).split("\n");
    pending = lines.pop()!;
    lines.forEach((line) => onEvent(JSON.parse(line) as ChatEvent));
  }
}
