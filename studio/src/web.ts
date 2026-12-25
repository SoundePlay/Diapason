import { createReadStream, statSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { extname, join, resolve, sep } from "node:path";
import { z } from "zod";
import type { ChatEvent } from "../../frontend/src/audio/change";
import { stepSeconds } from "../../frontend/src/audio/hum/rhythm";
import { chat, chatRequest, checkKey, MODELS, reason } from "./chat";
import { inWork } from "./files";
import { trustedHost } from "./host";
import { forgetKey, readKey, saveKey } from "./key";
import { trackWav } from "./render";
import { track } from "./schema";
import { presetsOf, soundfonts } from "./sounds";

const PORT = Number(process.env.STUDIO_PORT ?? 8080);
const PUBLIC = resolve(process.env.STUDIO_PUBLIC ?? "/app/public");
const SOUNDS = inWork("sons");
const MAX_BODY = 4 << 20;
const MAX_SECONDS = 600;
const TYPES: Record<string, string> = {
  ".css": "text/css",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".json": "application/json",
  ".mp3": "audio/mpeg",
  ".svg": "image/svg+xml",
  ".wav": "audio/wav",
  ".woff2": "font/woff2",
};

const stemRequest = track.pick({ soundfont: true, bank: true, program: true, drums: true, notes: true }).extend({ bpm: z.number().min(30).max(300) });

class Refused extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

function send(response: ServerResponse, status: number, type: string, body: string | Buffer) {
  response.writeHead(status, { "content-type": type, "x-content-type-options": "nosniff" });
  response.end(body);
}

async function json(request: IncomingMessage) {
  if (!request.headers["content-type"]?.startsWith("application/json")) throw new Refused(415, "JSON attendu.");
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY) throw new Refused(413, "Demande trop grosse.");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString()) as unknown;
}

async function stem(request: IncomingMessage) {
  const { bpm, ...wanted } = stemRequest.parse(await json(request));
  const font = soundfonts(SOUNDS).find((f) => f.name === wanted.soundfont);
  if (!font) throw new Refused(404, "Banque de sons inconnue.");
  if (wanted.notes.some((n) => (n.step + n.steps) * stepSeconds(bpm) > MAX_SECONDS)) throw new Refused(413, "Morceau trop long.");
  return trackWav({ ...wanted, name: "piste" }, bpm, font.file);
}

const apiKey = z.object({ key: z.string().trim().min(10).max(300) });

async function claude(request: IncomingMessage, response: ServerResponse) {
  if (request.method === "PUT") {
    const { key } = apiKey.parse(await json(request));
    await checkKey(key);
    saveKey(key);
  } else if (request.method === "DELETE") forgetKey();
  else if (request.method !== "GET") throw new Refused(404, "Introuvable.");
  send(response, 200, TYPES[".json"], JSON.stringify({ connected: !!readKey(), models: MODELS }));
}

async function talk(request: IncomingMessage, response: ServerResponse) {
  const wanted = chatRequest.parse(await json(request));
  const key = readKey();
  if (!key) throw new Refused(401, "Connecte d'abord ta clé Claude.");
  const stop = new AbortController();
  response.on("close", () => stop.abort());
  response.writeHead(200, { "content-type": "application/x-ndjson", "x-content-type-options": "nosniff" });
  const emit = (event: ChatEvent) => void response.write(`${JSON.stringify(event)}\n`);
  try {
    await chat(key, wanted, emit, stop.signal);
  } catch (error) {
    if (!stop.signal.aborted) {
      const message = reason(error);
      if (!message) console.error(error);
      emit({ type: "error", message: message ?? "Claude n'a pas pu répondre." });
    }
  }
  response.end();
}

function page(path: string) {
  const file = resolve(PUBLIC, `.${path}`);
  const found = file.startsWith(PUBLIC + sep) && statSync(file, { throwIfNoEntry: false })?.isFile();
  return found ? file : join(PUBLIC, "index.html");
}

async function handle(request: IncomingMessage, response: ServerResponse) {
  if (!trustedHost(request.headers.host)) throw new Refused(403, "Adresse refusée.");
  const path = decodeURIComponent(new URL(request.url ?? "/", "http://localhost").pathname);
  if (request.method === "GET" && path === "/api/sounds") {
    const fonts = soundfonts(SOUNDS).map((f) => ({ name: f.name, presets: presetsOf(f.file) }));
    return send(response, 200, TYPES[".json"], JSON.stringify(fonts));
  }
  if (request.method === "POST" && path === "/api/stem") return send(response, 200, TYPES[".wav"], await stem(request));
  if (path === "/api/claude") return claude(request, response);
  if (request.method === "POST" && path === "/api/chat") return talk(request, response);
  if (request.method !== "GET" || path.startsWith("/api/")) throw new Refused(404, "Introuvable.");
  const file = page(path);
  response.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream", "x-content-type-options": "nosniff" });
  createReadStream(file)
    .on("error", () => response.destroy())
    .pipe(response);
}

createServer((request, response) => {
  handle(request, response).catch((error: unknown) => {
    const refused = reason(error);
    const status = error instanceof Refused ? error.status : refused ? 502 : error instanceof SyntaxError || error instanceof URIError || error instanceof z.ZodError ? 400 : 500;
    if (status === 500) console.error(error);
    send(response, status, "text/plain; charset=utf-8", status === 500 ? "Le serveur a échoué." : (refused ?? (error as Error).message));
  });
}).listen(PORT, () => console.log(`Diapason est prêt : http://localhost:${PORT}/composer`));
