import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, posix } from "node:path";

const BUCKET = process.env.OVH_BUCKET ?? "fluffy-oppenheimer-5608";
const ENDPOINT = process.env.OVH_ENDPOINT ?? "https://s3.rbx.io.cloud.ovh.net";
const ORIGINS = ["https://diapason.barro-nicolas.workers.dev", "http://localhost:8080"];
const mode = process.argv[2];
const { OVH_ACCESS_KEY, OVH_SECRET_KEY } = process.env;
if (!OVH_ACCESS_KEY || !OVH_SECRET_KEY) {
  console.error("Renseigne OVH_ACCESS_KEY et OVH_SECRET_KEY avec les clés S3 de ton projet OVH.");
  process.exit(1);
}
const env = { ...process.env, AWS_ACCESS_KEY_ID: OVH_ACCESS_KEY, AWS_SECRET_ACCESS_KEY: OVH_SECRET_KEY, AWS_SESSION_TOKEN: "", AWS_DEFAULT_REGION: "rbx", AWS_REQUEST_CHECKSUM_CALCULATION: "when_required", AWS_RESPONSE_CHECKSUM_VALIDATION: "when_required" };
const s3 = (command, ...args) =>
  execFileSync("aws", ["s3api", command, "--bucket", BUCKET, "--endpoint-url", ENDPOINT, "--output", "json", ...args], { env, encoding: "utf8", maxBuffer: 64e6 });

const objects = JSON.parse(s3("list-objects-v2") || "{}").Contents ?? [];
const songs = new Map();
for (const { Key, Size } of objects.sort((a, b) => a.Key.localeCompare(b.Key, "fr", { numeric: true }))) {
  const folder = posix.dirname(Key);
  if (folder === "." || !/\.(wav|flac|opus|ogg|mp3|m4a)$/i.test(Key)) continue;
  const song = songs.get(folder) ?? { title: folder.replaceAll("/", " · "), tracks: [], bytes: 0 };
  song.tracks.push(Key);
  song.bytes += Size;
  songs.set(folder, song);
}

for (const { title, tracks, bytes } of songs.values()) console.log(`${title} : ${tracks.length} piste${tracks.length > 1 ? "s" : ""}, ${Math.round(bytes / 1e6)} Mo`);
console.log(`${songs.size} morceau${songs.size > 1 ? "x" : ""} dans ${BUCKET}.`);

if (mode !== "--public" && mode !== "--private") {
  console.log("Rien n'a été modifié. --public les rend téléchargeables par tout le monde et les affiche sur le site ; --private les referme.");
  process.exit(0);
}

const acl = mode === "--public" ? "public-read" : "private";
for (const { tracks } of songs.values()) for (const key of tracks) s3("put-object-acl", "--key", key, "--acl", acl);

const catalogue = join(tmpdir(), "catalogue.json");
writeFileSync(catalogue, JSON.stringify([...songs.values()].map(({ title, tracks }) => ({ title, tracks }))));
s3("put-object", "--key", "catalogue.json", "--body", catalogue, "--content-type", "application/json", "--acl", acl);
s3("put-bucket-cors", "--cors-configuration", JSON.stringify({ CORSRules: [{ AllowedOrigins: ORIGINS, AllowedMethods: ["GET", "HEAD"], AllowedHeaders: ["*"] }] }));
console.log(mode === "--public" ? "Publié." : "Refermé.");
