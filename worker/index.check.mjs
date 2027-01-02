import assert from "node:assert/strict";
import worker, { keysIn, sign, songsIn } from "./index.mjs";

const headers = await sign({
  host: "examplebucket.s3.amazonaws.com",
  path: "/",
  query: "max-keys=2&prefix=J",
  region: "us-east-1",
  accessKey: "AKIAIOSFODNN7EXAMPLE",
  secretKey: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
  date: new Date("2013-05-24T00:00:00Z"),
});
assert.ok(headers.authorization.endsWith("Signature=34b48302e7b5fa45bde8084f4b7868a86f0a534bc59db6670ed5711ef69dc6f7"));

assert.deepEqual(keysIn("<Key>a &amp; b/01.wav</Key><Key>c/l&#39;eau.opus</Key>"), ["a & b/01.wav", "c/l'eau.opus"]);
assert.deepEqual(songsIn(["culte/chant/10 Voix.wav", "culte/chant/2 Basse.wav", "racine.wav", "culte/chant/notes.txt"]), [
  { title: "culte · chant", tracks: ["culte/chant/2 Basse.wav", "culte/chant/10 Voix.wav"] },
]);
assert.deepEqual(songsIn(["a/01-voix.wav", "a/Mix.wav", "a/02-mixette.wav", "b/mix.wav"]).map((s) => s.tracks), [["a/01-voix.wav", "a/02-mixette.wav"], ["b/mix.wav"]]);

globalThis.fetch = async () => new Response("<Error><Code>AccessDenied</Code><RequestId>x</RequestId></Error>", { status: 403 });
const refused = await worker.fetch(new Request("https://site/library/catalogue.json"), { OVH_ACCESS_KEY: "a", OVH_SECRET_KEY: "b" });
assert.equal(await refused.text(), "OVH a répondu 403 AccessDenied");
globalThis.fetch = async (_, { headers }) => new Response("ab", { status: 206, headers: { "content-range": `${headers.range}/9` } });
const part = await worker.fetch(new Request("https://site/library/a/b.wav", { headers: { range: "bytes=0-1" } }), { OVH_ACCESS_KEY: "a", OVH_SECRET_KEY: "b" });
assert.equal(part.status, 206);
assert.equal(part.headers.get("content-range"), "bytes=0-1/9");
console.log("worker.check ok");
