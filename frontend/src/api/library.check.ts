import assert from "node:assert/strict";
import { excerptRange, openFolder, songsIn, trackUrl, wavHeader, wavLayout, wavSeconds } from "./library";

assert.deepEqual(songsIn([{ title: "a", tracks: ["x.wav"] }, { title: "b" }, { title: 1, tracks: [] }, { title: "c", tracks: [2] }, null]), [{ title: "a", tracks: ["x.wav"] }]);
assert.deepEqual(songsIn({ error: "AccessDenied" }), []);
assert.equal(trackUrl("culte 1/chant #2/01 Kick.opus"), "/library/culte%201/chant%20%232/01%20Kick.opus");
const songs = [
  { title: "a", tracks: ["culte/chant 1/01.wav"] },
  { title: "b", tracks: ["culte/chant 2/01.wav"] },
  { title: "c", tracks: ["culte bis/01.wav"] },
];
assert.deepEqual(openFolder(songs, ""), { folders: ["culte", "culte bis"], song: undefined });
assert.deepEqual(openFolder(songs, "culte"), { folders: ["chant 1", "chant 2"], song: undefined });
assert.deepEqual(openFolder(songs, "culte bis"), { folders: [], song: songs[2] });
const fmt = new Uint8Array(24);
fmt.set([102, 109, 116, 32, 16, 0, 0, 0, 1, 0, 1, 0]);
new DataView(fmt.buffer).setUint32(16, 288000, true);
new DataView(fmt.buffer).setUint16(20, 3, true);
const head = new Uint8Array(await wavHeader(fmt, 288000 * 600).arrayBuffer());
const layout = wavLayout(head)!;
assert.equal(layout.dataAt, 44);
const wav = { ...layout, total: 44 + 288000 * 600 };
assert.equal(wavSeconds(wav), 600);
assert.deepEqual(excerptRange(wav, { start: 120, seconds: 60 }), [44 + 288000 * 120, 44 + 288000 * 180]);
assert.deepEqual(excerptRange(wav, { start: 590, seconds: 60 }), [44 + 288000 * 590, wav.total]);
assert.equal(wavLayout(new Uint8Array(100)), null);
console.log("library.check ok");
