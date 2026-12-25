import { createReadStream, statSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { extname, join, resolve, sep } from "node:path";
import { z } from "zod";
import type { ChatEvent } from "../../frontend/src/audio/change";
import { stepSeconds } from "../../frontend/src/audio/hum/rhythm";
import { chatRequest, prepare, reason } from "./chat";
import { chatgptStatus, finishSignIn, signInUrl, signOut } from "./chatgpt";
import { checkKey, MODELS } from "./claude";
import { inWork } from "./files";
import { trustedHost } from "./host";
import { forgetKey, readKey, saveKey } from "./key";
import { addSkill, addSoundfont, MAX_SKILL, removeSkill, removeSoundfont, skills } from "./library";
import { Refused } from "./refused";
import { trackWav } from "./render";
import { track } from "./schema";
import { presetsOf, soundfonts } from "./sounds";
import { countSyllables, rhymes } from "./words";

const PORT = Number(process.env.STUDIO_PORT ?? 8080);
const PUBLIC = resolve(process.env.STUDIO_PUBLIC ?? "/app/public");
const SOUNDS = inWork("sons");
const SKILLS = inWork("skills");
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

function send(response: ServerResponse, status: number, type: string, body: string | Buffer) {
  response.writeHead(status, { "content-type": type, "x-content-type-options": "nosniff" });
  response.end(body);
}

async function read(request: IncomingMessage) {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY) throw new Refused(413, "Demande trop grosse.");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString();
}

async function json(request: IncomingMessage) {
  if (!request.headers["content-type"]?.startsWith("application/json")) throw new Refused(415, "JSON attendu.");
  return JSON.parse(await read(request)) as unknown;
}

async function stem(request: IncomingMessage) {
  const { bpm, ...wanted } = stemRequest.parse(await json(request));
  const font = soundfonts(SOUNDS).find((f) => f.name === wanted.soundfont);
  if (!font) throw new Refused(404, "Banque de sons inconnue.");
  if (wanted.notes.some((n) => (n.step + n.steps) * stepSeconds(bpm) > MAX_SECONDS)) throw new Refused(413, "Morceau trop long.");
  return trackWav({ ...wanted, name: "piste" }, bpm, font.file);
}

async function sounds(request: IncomingMessage, response: ServerResponse, name: string) {
  if (request.method === "PUT") await addSoundfont(SOUNDS, name, request);
  else if (request.method === "DELETE") removeSoundfont(SOUNDS, name);
  else if (request.method !== "GET" || name) throw new Refused(404, "Introuvable.");
  const fonts = soundfonts(SOUNDS).map((f) => ({ name: f.name, added: f.origin === "ajoutée", presets: presetsOf(f.file) }));
  send(response, 200, TYPES[".json"], JSON.stringify(fonts));
}

async function added(request: IncomingMessage, response: ServerResponse, name: string) {
  if (request.method === "PUT") {
    if (Number(request.headers["content-length"]) > 4 * MAX_SKILL) throw new Refused(413, `Skill trop long : ${MAX_SKILL} caractères au maximum.`);
    addSkill(SKILLS, name, await read(request));
  } else if (request.method === "DELETE") removeSkill(SKILLS, name);
  else if (request.method !== "GET" || name) throw new Refused(404, "Introuvable.");
  send(response, 200, TYPES[".json"], JSON.stringify(skills(SKILLS)));
}

const lyrics = z.object({ lines: z.array(z.string().max(300)).max(200) });

const apiKey = z.object({ key: z.string().trim().min(10).max(300) });

async function ai(response: ServerResponse, notice?: string) {
  const status = { claude: { connected: !!readKey(), models: MODELS }, chatgpt: await chatgptStatus(), notice };
  send(response, 200, TYPES[".json"], JSON.stringify(status));
}

async function claudeKey(request: IncomingMessage, response: ServerResponse) {
  if (request.method === "PUT") {
    const { key } = apiKey.parse(await json(request));
    await checkKey(key);
    saveKey(key);
  } else if (request.method === "DELETE") forgetKey();
  else throw new Refused(404, "Introuvable.");
  await ai(response);
}

function signIn(request: IncomingMessage, response: ServerResponse) {
  const [name, port = "80"] = request.headers.host!.split(":");
  if (name !== "localhost" && name !== "127.0.0.1") throw new Refused(403, "Connecte ChatGPT depuis l'ordinateur où tourne Diapason, à l'adresse http://localhost.");
  response.writeHead(302, { location: signInUrl(port), "cache-control": "no-store" });
  response.end();
}

async function talk(request: IncomingMessage, response: ServerResponse) {
  const run = await prepare(chatRequest.parse(await json(request)));
  const stop = new AbortController();
  response.on("close", () => stop.abort());
  response.writeHead(200, { "content-type": "application/x-ndjson", "x-content-type-options": "nosniff" });
  const emit = (event: ChatEvent) => void response.write(`${JSON.stringify(event)}\n`);
  try {
    await run(emit, stop.signal);
  } catch (error) {
    if (!stop.signal.aborted) {
      const message = reason(error);
      if (!message) console.error(error);
      emit({ type: "error", message: message ?? "L'IA n'a pas pu répondre." });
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
  const url = new URL(request.url ?? "/", "http://localhost");
  const path = decodeURIComponent(url.pathname);
  const [, collection, item = ""] = /^\/api\/(sounds|skills)(?:\/(.+))?$/.exec(path) ?? [];
  if (collection) return (collection === "sounds" ? sounds : added)(request, response, item);
  if (request.method === "POST" && path === "/api/stem") return send(response, 200, TYPES[".wav"], await stem(request));
  if (request.method === "GET" && path === "/api/ai") return ai(response);
  if (request.method === "POST" && path === "/api/lyrics") return send(response, 200, TYPES[".json"], JSON.stringify(lyrics.parse(await json(request)).lines.map(countSyllables)));
  if (request.method === "GET" && path === "/api/rhymes") return send(response, 200, TYPES[".json"], JSON.stringify(rhymes((url.searchParams.get("word") ?? "").slice(0, 40))));
  if (path === "/api/claude") return claudeKey(request, response);
  if (request.method === "DELETE" && path === "/api/chatgpt") return ai(response, await signOut());
  if (request.method === "GET" && path === "/api/chatgpt/login") return signIn(request, response);
  if (request.method === "GET" && path === "/auth/callback") {
    await finishSignIn(url.searchParams);
    return send(response, 200, "text/plain; charset=utf-8", "ChatGPT est connecté. Ferme cet onglet et reviens sur Diapason.");
  }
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
