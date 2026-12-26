import assert from "node:assert/strict";
import { songsIn, trackUrl } from "./library";

assert.deepEqual(songsIn([{ title: "a", tracks: ["x.wav"] }, { title: "b" }, { title: 1, tracks: [] }, { title: "c", tracks: [2] }, null]), [{ title: "a", tracks: ["x.wav"] }]);
assert.deepEqual(songsIn({ error: "AccessDenied" }), []);
assert.ok(trackUrl("culte 1/chant #2/01 Kick.opus").endsWith(".ovh.net/culte%201/chant%20%232/01%20Kick.opus"));
console.log("library.check ok");
