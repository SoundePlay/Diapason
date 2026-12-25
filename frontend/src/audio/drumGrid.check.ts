import assert from "node:assert/strict";
import { hitSteps, loopSteps, PARTS, withMotif } from "./drumGrid";

const rows = withMotif("Rock");
assert.equal(rows.length, PARTS.length);
assert.deepEqual(hitSteps(rows[0], { bars: 1, rows }, 32), [0, 8, 10, 16, 24, 26]);
assert.deepEqual(hitSteps(rows[1], { bars: 1, rows }, 6), [4]);
rows[1].steps[20] = false;
assert.deepEqual(hitSteps(rows[1], { bars: 2, rows }, 32), [4, 12, 28]);
assert.deepEqual(hitSteps(rows[1], { bars: 1, rows }, 32), [4, 12, 20, 28]);
assert.deepEqual(hitSteps({ ...rows[0], muted: true }, { bars: 1, rows }, 32), []);
assert.deepEqual(hitSteps(rows[0], { bars: 1, rows }, -3), []);
assert.equal(loopSteps({ bars: 2, rows }), 32);

const tuned = withMotif("House", rows.map((r) => ({ ...r, tune: 3 })));
assert.ok(tuned.every((r) => r.tune === 3));
assert.ok(tuned[4].steps[4] && !tuned[1].steps[4]);
console.log("drumGrid.check ok");
