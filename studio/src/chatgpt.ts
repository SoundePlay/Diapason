import { createHash, randomBytes, randomUUID } from "node:crypto";
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { z } from "zod";
import type { ChatEvent } from "../../frontend/src/audio/change";
import { CUT, MAX_TURNS, prompt, TOOLS } from "./arrange";
import type { Ask } from "./claude";
import { inWork } from "./files";
import { instructions } from "./library";
import { Refused } from "./refused";
import { applied } from "./words";

const ISSUER = "https://auth.openai.com";
const AUTHORIZE = `${ISSUER}/api/accounts/authorize`;
const TOKEN = `${ISSUER}/api/accounts/oauth/token`;
const REVOKE = `${ISSUER}/api/accounts/oauth/revoke`;
const API = "https://api.openai.com/v1";
const PLAN = "chatgpt.tokens.use.direct";
const SCOPE = `openid profile email offline_access resource.invoke ${PLAN}`;
const ATTEMPT_MS = 10 * 60_000;
const signingKeys = createRemoteJWKSet(new URL(`${ISSUER}/.well-known/jwks.json`));

const EXPIRED = "La connexion ChatGPT a expiré : reconnecte-toi.";
const KNOWN: Record<string, string> = {
  subscription_sharing_usage_limit_exceeded: "Limite d'usage atteinte : regarde tes réglages ChatGPT.",
  subscription_sharing_user_not_eligible: "Ton compte ou ton espace ChatGPT ne permet pas d'utiliser l'abonnement ici.",
  subscription_sharing_usage_unavailable: "ChatGPT est momentanément indisponible, réessaie.",
  subscription_sharing_user_unavailable: "ChatGPT est momentanément indisponible, réessaie.",
};
const DEAD_TOKEN = ["invalid_grant", "invalid_refresh_token", "token_expired", "refresh_token_expired", "refresh_token_invalidated", "refresh_token_reused"];

interface Account {
  hostId: string;
  clientId?: string;
  subject?: string;
  email?: string;
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  askConsent?: boolean;
}

const file = () => inWork("chatgpt.json");

function load(): Account {
  try {
    return JSON.parse(readFileSync(file(), "utf8")) as Account;
  } catch {
    return { hostId: `urn:uuid:${randomUUID()}` };
  }
}

function save(account: Account) {
  writeFileSync(`${file()}.tmp`, JSON.stringify(account), { mode: 0o600 });
  renameSync(`${file()}.tmp`, file());
}

const signedOut = ({ hostId, clientId, subject, email }: Account): Account => ({ hostId, clientId, subject, email });

const call = (url: string, init: RequestInit) =>
  fetch(url, init).catch((error: unknown) => {
    if (init.signal?.aborted) throw error;
    throw new Refused(502, "Impossible de joindre OpenAI. Vérifie ta connexion.");
  });

const errorBody = z.object({ error: z.union([z.string(), z.object({ code: z.string().nullish(), message: z.string().nullish() })]).optional(), detail: z.string().optional() });

async function errorOf(response: Response) {
  const { error, detail } = errorBody.catch({}).parse(await response.json().catch(() => ({})));
  return typeof error === "string" ? { code: error, message: detail } : { code: error?.code, message: error?.message ?? detail };
}

function failure({ code, message }: { code?: string | null; message?: string | null }, status?: number) {
  if (code && KNOWN[code]) return new Refused(502, KNOWN[code]);
  if (status === 401) return new Refused(401, "ChatGPT a refusé la connexion : déconnecte-toi puis reconnecte-toi.");
  return new Refused(502, `ChatGPT a répondu : ${message ?? code ?? status}`);
}

const tokenReply = z.object({
  access_token: z.string(),
  refresh_token: z.string().optional(),
  id_token: z.string().optional(),
  expires_in: z.number().default(3600),
  scope: z.string().default(""),
});

async function token(body: Record<string, string>) {
  const response = await call(TOKEN, { method: "POST", body: new URLSearchParams({ ...body, resource: API }) });
  if (response.ok) return { reply: tokenReply.parse(await response.json()) };
  return { error: await errorOf(response), status: response.status };
}

const random = () => randomBytes(32).toString("base64url");

const attempts = new Map<string, { nonce: string; verifier: string; redirect: string; clientId?: string; until: number }>();

export function signInUrl(port: string) {
  const account = load();
  save(account);
  attempts.forEach((attempt, key) => attempt.until < Date.now() && attempts.delete(key));
  const state = random();
  const attempt = { nonce: random(), verifier: random(), redirect: `http://127.0.0.1:${port}/auth/callback`, clientId: account.clientId, until: Date.now() + ATTEMPT_MS };
  attempts.set(state, attempt);
  const url = new URL(AUTHORIZE);
  url.search = new URLSearchParams({
    client_id: account.clientId ?? "dynamic_agent_client",
    ...(!account.clientId && { agent_name_hint: "Diapason" }),
    ...(account.clientId && account.email && { login_hint: account.email }),
    ...(account.askConsent && { prompt: "consent" }),
    ext_agent_host_id: account.hostId,
    response_type: "code",
    redirect_uri: attempt.redirect,
    scope: SCOPE,
    resource: API,
    state,
    nonce: attempt.nonce,
    code_challenge_method: "S256",
    code_challenge: createHash("sha256").update(attempt.verifier).digest("base64url"),
  }).toString();
  return url.href;
}

export async function finishSignIn(query: URLSearchParams) {
  const state = query.get("state") ?? "";
  const attempt = attempts.get(state);
  attempts.delete(state);
  if (!attempt || attempt.until < Date.now()) throw new Refused(400, "Cette connexion a expiré. Relance-la depuis Diapason.");
  if (query.has("error")) throw new Refused(400, query.get("error") === "access_denied" ? "Connexion annulée." : "ChatGPT n'a pas terminé la connexion.");
  const issued = query.get("client_id");
  const clientId = attempt.clientId ?? issued;
  const code = query.get("code");
  const wrongSender = query.has("iss") && query.get("iss") !== ISSUER;
  if (!code || !clientId || (issued && issued !== clientId) || wrongSender) throw new Refused(400, "Réponse de connexion incomplète. Recommence depuis Diapason.");
  save({ ...load(), clientId });
  const { reply, error } = await token({ grant_type: "authorization_code", client_id: clientId, code, code_verifier: attempt.verifier, redirect_uri: attempt.redirect });
  if (!reply?.id_token) throw new Refused(502, `ChatGPT n'a pas validé la connexion (${error?.code ?? "sans jeton"}). Recommence.`);
  const { payload } = await jwtVerify(reply.id_token, signingKeys, { issuer: ISSUER, audience: clientId });
  if (!payload.sub || payload.nonce !== attempt.nonce) throw new Refused(400, "Jeton de connexion refusé. Recommence.");
  const account = load();
  if (account.subject && account.subject !== payload.sub) throw new Refused(400, "Ce n'est pas le même compte ChatGPT qu'avant. Pour changer de compte, supprime studio-data/chatgpt.json.");
  const known = { hostId: account.hostId, clientId, subject: payload.sub, email: typeof payload.email === "string" ? payload.email : undefined };
  if (!reply.scope.split(" ").includes(PLAN)) {
    save({ ...known, askConsent: true });
    throw new Refused(400, "Tu n'as pas autorisé Diapason à utiliser ton abonnement. Relance la connexion et accepte.");
  }
  save({ ...known, accessToken: reply.access_token, refreshToken: reply.refresh_token, expiresAt: Date.now() + reply.expires_in * 1000 });
}

async function refresh(account: Account) {
  if (!account.refreshToken || !account.clientId) {
    save(signedOut(account));
    throw new Refused(401, EXPIRED);
  }
  const { reply, error, status } = await token({ grant_type: "refresh_token", client_id: account.clientId, refresh_token: account.refreshToken });
  if (reply) {
    save({ ...account, accessToken: reply.access_token, refreshToken: reply.refresh_token ?? account.refreshToken, expiresAt: Date.now() + reply.expires_in * 1000 });
    return reply.access_token;
  }
  if (error.code === "invalid_client") save({ hostId: account.hostId });
  else if (error.code && DEAD_TOKEN.includes(error.code)) save(signedOut(account));
  else throw failure(error, status);
  throw new Refused(401, EXPIRED);
}

let refreshing: Promise<string> | null = null;

export async function accessToken() {
  const account = load();
  if (!account.accessToken) throw new Refused(401, "Connecte-toi d'abord avec ChatGPT.");
  if (Date.now() < (account.expiresAt ?? 0) - 60_000) return account.accessToken;
  return (refreshing ??= refresh(account).finally(() => (refreshing = null)));
}

export async function signOut() {
  const account = load();
  let confirmed = true;
  if (account.refreshToken && account.clientId) {
    const body = new URLSearchParams({ token: account.refreshToken, token_type_hint: "refresh_token", client_id: account.clientId });
    confirmed = await call(REVOKE, { method: "POST", body }).then(
      (response) => response.ok,
      () => false,
    );
  }
  save(signedOut(account));
  return confirmed ? undefined : "Déconnecté ici, mais OpenAI n'a pas confirmé : retire aussi Diapason dans les réglages de ChatGPT.";
}

const catalog = z.object({ models: z.array(z.object({ slug: z.string(), display_name: z.string(), visibility: z.string().optional() })) });

async function models() {
  const response = await call(`${API}/models`, { headers: { authorization: `Bearer ${await accessToken()}` } });
  if (!response.ok) throw failure(await errorOf(response), response.status);
  return catalog
    .parse(await response.json())
    .models.filter((model) => model.visibility === "list")
    .map((model) => ({ id: model.slug, name: model.display_name }));
}

export async function chatgptStatus() {
  if (!load().accessToken) return { connected: false, models: [] };
  try {
    return { connected: true, models: await models(), email: load().email };
  } catch (error) {
    if (!(error instanceof Refused)) console.error(error);
    return { connected: !!load().accessToken, models: [], error: error instanceof Refused ? error.message : "La liste des modèles ChatGPT est illisible." };
  }
}

type Item = Record<string, unknown> & { type?: string; name?: string; call_id?: string; arguments?: string };
type StreamEvent = { type: string; delta?: string; item?: Item; code?: string; message?: string; response?: { error?: { code?: string; message?: string } } };

async function* events(response: Response) {
  let pending = "";
  for await (const chunk of response.body!.pipeThrough(new TextDecoderStream())) {
    const blocks = (pending + chunk).split(/\r?\n\r?\n/);
    pending = blocks.pop()!;
    for (const block of blocks) {
      const data = block
        .split(/\r?\n/)
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5))
        .join("\n")
        .trim();
      if (data && data !== "[DONE]") yield JSON.parse(data) as StreamEvent;
    }
  }
}

function use(wanted: Item, song: Ask["song"], emit: (event: ChatEvent) => void) {
  const tool = TOOLS.find((candidate) => candidate.name === wanted.name);
  if (!tool) return "Outil inconnu.";
  try {
    const change = tool.change(JSON.parse(wanted.arguments ?? ""));
    emit({ type: "change", change });
    return applied(change, song);
  } catch (error) {
    return `Refusé : ${(error as Error).message}`;
  }
}

const tools = [
  {
    type: "namespace",
    name: "diapason",
    description: "Modifier le morceau ouvert dans Diapason.",
    tools: TOOLS.map(({ name, description, schema }) => ({ type: "function", name, description, parameters: z.toJSONSchema(schema, { io: "input" }), strict: false })),
  },
];

export async function chatgpt({ model, history, song, text }: Ask, emit: (event: ChatEvent) => void, signal: AbortSignal) {
  const input: unknown[] = [...history, { role: "user", content: prompt(song, text).map((part) => ({ type: "input_text", text: part })) }];
  const system = instructions(inWork("skills"));
  let spoken = false;
  for (let turn = 0; turn < MAX_TURNS; turn++) {
    const response = await call(`${API}/responses`, {
      method: "POST",
      signal,
      headers: { authorization: `Bearer ${await accessToken()}`, "content-type": "application/json" },
      body: JSON.stringify({ model, instructions: system, input, tools, store: false, stream: true, include: ["reasoning.encrypted_content"] }),
    });
    if (!response.ok) throw failure(await errorOf(response), response.status);
    const calls: Item[] = [];
    let completed = false;
    let first = true;
    for await (const event of events(response)) {
      if ((event.type === "response.output_text.delta" || event.type === "response.refusal.delta") && event.delta) {
        emit({ type: "text", text: spoken && first ? `\n\n${event.delta}` : event.delta });
        spoken = true;
        first = false;
      } else if (event.type === "response.output_item.done" && event.item) {
        input.push(event.item);
        if (event.item.type === "function_call") calls.push(event.item);
      } else if (event.type === "response.completed") completed = true;
      else if (event.type === "response.failed") throw failure(event.response?.error ?? {});
      else if (event.type === "error") throw failure(event);
    }
    if (!completed) break;
    if (!calls.length) return emit({ type: "done", history: input });
    for (const wanted of calls) input.push({ type: "function_call_output", call_id: wanted.call_id, output: use(wanted, song, emit) });
  }
  emit({ type: "error", message: CUT });
}
