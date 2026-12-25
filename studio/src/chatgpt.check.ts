import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import type { ChatEvent } from "../../frontend/src/audio/change";

process.env.STUDIO_WORK = mkdtempSync(join(tmpdir(), "chatgpt-"));
const { chatgpt, chatgptStatus, finishSignIn, signInUrl, signOut } = await import("./chatgpt");

const { privateKey, publicKey } = await generateKeyPair("RS256");
const jwk = { ...(await exportJWK(publicKey)), kid: "k1", alg: "RS256" };
const sent: Record<string, any>[] = [];
let granted = "openid chatgpt.tokens.use.direct";
let nonce = "";
let expiresIn = 3600;

const sse = (events: object[]) => new Response(events.map((event) => `event: x\ndata: ${JSON.stringify(event)}\n\n`).join(""));
const done = (item: object) => ({ type: "response.output_item.done", item });
const callItem = { type: "function_call", namespace: "diapason", name: "remove_instrument", call_id: "c1", arguments: '{"id":2}' };
const badItem = { ...callItem, call_id: "c2", arguments: '{"id":500}' };
const replies = [
  [done(callItem), done(badItem), { type: "response.completed" }],
  [{ type: "response.output_text.delta", delta: "Retiré." }, done({ type: "message" }), { type: "response.completed" }],
];

globalThis.fetch = async (url: any, init: any = {}) => {
  const path = new URL(url).pathname;
  if (path.endsWith("jwks.json")) return Response.json({ keys: [jwk] });
  if (path.endsWith("/token")) {
    sent.push(Object.fromEntries(init.body));
    const idToken = await new SignJWT({ nonce, email: "a@b.c" })
      .setProtectedHeader({ alg: "RS256", kid: "k1" })
      .setIssuer("https://auth.openai.com")
      .setAudience("oaiapp_1")
      .setSubject("user")
      .setExpirationTime("1h")
      .sign(privateKey);
    return Response.json({ access_token: `access${sent.length}`, refresh_token: "r", id_token: idToken, expires_in: expiresIn, scope: granted });
  }
  if (path.endsWith("/models")) return Response.json({ models: [{ slug: "gpt-x", display_name: "GPT X", visibility: "list" }, { slug: "hidden", display_name: "H", visibility: "hide" }] });
  if (path.endsWith("/revoke")) return new Response("");
  sent.push(JSON.parse(init.body));
  return sse(replies.shift()!);
};

const start = () => {
  const url = new URL(signInUrl("8080"));
  nonce = url.searchParams.get("nonce")!;
  return url.searchParams;
};
const back = (state: string) => new URLSearchParams({ code: "c", state, client_id: "oaiapp_1" });
const stored = () => JSON.parse(readFileSync(join(process.env.STUDIO_WORK!, "chatgpt.json"), "utf8"));

const first = start();
assert.equal(first.get("client_id"), "dynamic_agent_client");
assert.equal(first.get("redirect_uri"), "http://127.0.0.1:8080/auth/callback");
await assert.rejects(finishSignIn(back("forged")), /expiré/);

granted = "openid";
await assert.rejects(finishSignIn(back(first.get("state")!)), /abonnement/);
assert.equal(stored().accessToken, undefined);

granted = "openid chatgpt.tokens.use.direct";
const second = start();
assert.equal(second.get("client_id"), "oaiapp_1");
assert.equal(second.get("prompt"), "consent");
nonce = "another";
await assert.rejects(finishSignIn(back(second.get("state")!)), /refusé/);

expiresIn = 0;
const third = start();
await finishSignIn(back(third.get("state")!));
assert.equal(createHash("sha256").update(sent.at(-1)!.code_verifier).digest("base64url"), third.get("code_challenge"));
assert.equal(statSync(join(process.env.STUDIO_WORK!, "chatgpt.json")).mode & 0o777, 0o600);
await assert.rejects(finishSignIn(back(third.get("state")!)), /expiré/);

expiresIn = 3600;
assert.deepEqual((await chatgptStatus()).models, [{ id: "gpt-x", name: "GPT X" }]);
assert.equal(sent.at(-1)!.grant_type, "refresh_token");

const events: ChatEvent[] = [];
await chatgpt({ model: "gpt-x", history: [], song: { tempo: 90 }, text: "Retire la basse" }, (event) => events.push(event), new AbortController().signal);
assert.deepEqual(
  events.map((event) => event.type),
  ["change", "text", "done"],
);
const [asked, followUp] = sent.slice(-2);
assert.equal(asked.store, false);
assert.equal(asked.stream, true);
assert.equal(asked.tools[0].tools.length, 4);
const outputs = followUp.input.filter((item: any) => item.type === "function_call_output");
assert.equal(outputs[0].output, "Appliqué.");
assert.match(outputs[1].output, /^Refusé/);

assert.equal(await signOut(), undefined);
assert.equal(stored().refreshToken, undefined);
assert.equal(stored().clientId, "oaiapp_1");
console.log("chatgpt.check ok");
