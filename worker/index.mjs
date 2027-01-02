const ENDPOINT = "https://fluffy-oppenheimer-5608.s3.rbx.io.cloud.ovh.net";
const REGION = "rbx";
const PREFIX = "/library/";
const AUDIO = /^.+\/[^/]+\.(wav|flac|opus|ogg|mp3|m4a)$/i;
const FULL_MIX = /\/mix\.[^./]+$/i;
const EMPTY = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
const encoder = new TextEncoder();

const hex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, "0")).join("");

async function hmac(key, text) {
  const imported = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return crypto.subtle.sign("HMAC", imported, encoder.encode(text));
}

export const encode = (text) => encodeURIComponent(text).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

export async function sign({ host, path, query, region, accessKey, secretKey, date }) {
  const stamp = date.toISOString().replace(/[-:]|\.\d{3}/g, "");
  const day = stamp.slice(0, 8);
  const scope = `${day}/${region}/s3/aws4_request`;
  const signed = "host;x-amz-content-sha256;x-amz-date";
  const canonical = ["GET", path, query, `host:${host}`, `x-amz-content-sha256:${EMPTY}`, `x-amz-date:${stamp}`, "", signed, EMPTY].join("\n");
  const toSign = ["AWS4-HMAC-SHA256", stamp, scope, hex(await crypto.subtle.digest("SHA-256", encoder.encode(canonical)))].join("\n");
  let key = encoder.encode(`AWS4${secretKey}`);
  for (const part of [day, region, "s3", "aws4_request"]) key = await hmac(key, part);
  return {
    "x-amz-content-sha256": EMPTY,
    "x-amz-date": stamp,
    authorization: `AWS4-HMAC-SHA256 Credential=${accessKey}/${scope},SignedHeaders=${signed},Signature=${hex(await hmac(key, toSign))}`,
  };
}

async function ovh(env, key, params = {}, range) {
  const endpoint = new URL(env.OVH_ENDPOINT ?? ENDPOINT);
  const path = `${endpoint.pathname.replace(/\/$/, "")}/${key.split("/").map(encode).join("/")}`;
  const query = Object.keys(params).sort().map((name) => `${encode(name)}=${encode(params[name])}`).join("&");
  const headers = await sign({ host: endpoint.host, path, query, region: REGION, accessKey: env.OVH_ACCESS_KEY, secretKey: env.OVH_SECRET_KEY, date: new Date() });
  return fetch(`${endpoint.origin}${path}${query && `?${query}`}`, { headers: { ...headers, ...(range && { range }) } });
}

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const unescapeXml = (text) =>
  text.replace(/&(#x?)?(\w+);/g, (all, number, name) => (number ? String.fromCodePoint(parseInt(name, number === "#x" ? 16 : 10)) : (ENTITIES[name] ?? all)));

export const keysIn = (xml) => [...xml.matchAll(/<Key>([^<]*)<\/Key>/g)].map((m) => unescapeXml(m[1]));

export function songsIn(keys) {
  const songs = new Map();
  for (const key of keys.filter((k) => AUDIO.test(k)).sort((a, b) => a.localeCompare(b, "fr", { numeric: true }))) {
    const folder = key.slice(0, key.lastIndexOf("/"));
    songs.set(folder, [...(songs.get(folder) ?? []), key]);
  }
  return [...songs].map(([folder, tracks]) => ({ title: folder.replaceAll("/", " · "), tracks: tracks.length > 1 ? tracks.filter((t) => !FULL_MIX.test(t)) : tracks }));
}

async function catalogue(env) {
  const keys = [];
  let token;
  do {
    const response = await ovh(env, "", { "list-type": "2", ...(token && { "continuation-token": token }) });
    if (!response.ok) {
      const reason = /<Code>(\w+)<\/Code>/.exec(await response.text())?.[1] ?? "";
      return new Response(`OVH a répondu ${response.status} ${reason}`.trim(), { status: 502 });
    }
    const xml = await response.text();
    keys.push(...keysIn(xml));
    token = /<NextContinuationToken>([^<]*)</.exec(xml)?.[1];
  } while (token);
  return Response.json(songsIn(keys), { headers: { "cache-control": "public, max-age=60" } });
}

async function track(env, key, range) {
  if (!AUDIO.test(key)) return new Response("Introuvable", { status: 404 });
  const response = await ovh(env, key, {}, range);
  if (!response.ok) return new Response("Introuvable", { status: 404 });
  const part = response.headers.get("content-range");
  return new Response(response.body, {
    status: response.status,
    headers: {
      "content-type": "application/octet-stream",
      "x-content-type-options": "nosniff",
      "cache-control": part ? "no-store" : "public, max-age=86400",
      ...(part && { "content-range": part }),
    },
  });
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (!pathname.startsWith(PREFIX) || request.method !== "GET") return env.ASSETS.fetch(request);
    if (!env.OVH_ACCESS_KEY || !env.OVH_SECRET_KEY) return new Response("Clés OVH absentes", { status: 503 });
    let key;
    try {
      key = decodeURIComponent(pathname.slice(PREFIX.length));
    } catch {
      return new Response("Introuvable", { status: 404 });
    }
    return key === "catalogue.json" ? catalogue(env) : track(env, key, request.headers.get("range"));
  },
};
