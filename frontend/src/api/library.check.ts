import assert from "node:assert/strict";
import { openFolder, songsIn, trackUrl } from "./library";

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
console.log("library.check ok");
