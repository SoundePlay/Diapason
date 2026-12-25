import type { ChatEvent } from "../audio/change";

export type Provider = "claude" | "chatgpt";

interface Connection {
  connected: boolean;
  models: { id: string; name: string }[];
}

export interface AiStatus {
  claude: Connection;
  chatgpt: Connection & { email?: string; error?: string };
  notice?: string;
}

export interface Question {
  provider: Provider;
  model: string;
  history: unknown[];
  song: object;
  text: string;
}

const JSON_TYPE = { "content-type": "application/json" };

async function ai(method: string, path: string, body?: object) {
  const response = await fetch(path, { method, headers: body && JSON_TYPE, body: body && JSON.stringify(body) });
  if (!response.ok) throw new Error(await response.text());
  return (await response.json()) as AiStatus;
}

export const aiStatus = () => ai("GET", "/api/ai");
export const connectClaude = (key: string) => ai("PUT", "/api/claude", { key });
export const disconnect = (provider: Provider) => ai("DELETE", `/api/${provider}`);

async function skills(method: string, path: string, body?: File) {
  const response = await fetch(path, { method, body });
  if (!response.ok) throw new Error(await response.text());
  return (await response.json()) as string[];
}

export const listSkills = () => skills("GET", "/api/skills");
export const addSkill = (file: File) => skills("PUT", `/api/skills/${encodeURIComponent(file.name)}`, file);
export const removeSkill = (name: string) => skills("DELETE", `/api/skills/${encodeURIComponent(name)}`);

export async function askAi(question: Question, onEvent: (event: ChatEvent) => void, signal: AbortSignal) {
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
