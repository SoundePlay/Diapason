import assert from "node:assert/strict";
import { place, retune, trimmed } from "./clips";

const clip = [new Float32Array([1, 0.5]), new Float32Array([-1, -0.5])];
assert.deepEqual([...place([{ clip, at: 1, gain: 0.5 }], 4)[0]], [0, 0.5, 0.25, 0]);
assert.deepEqual([...place([{ clip, at: -1, gain: 1 }], 2)[0]], [0.5, 0]);
assert.deepEqual([...place([{ clip, at: 3, gain: 1 }, { clip, at: 3, gain: 1 }], 4, 0.5)[1]], [0, 0, 0, -1]);
assert.equal(retune(clip, 0), clip);
const ramp = [new Float32Array([0, 1, 2, 3, 4]), new Float32Array(5)];
assert.deepEqual([...retune(ramp, 12)[0]], [0, 2, 4]);
assert.equal(retune(ramp, -12)[0].length, 9);
assert.equal(retune(ramp, -12)[0][1], 0.5);
assert.equal(trimmed([new Float32Array([1, 0, 0]), new Float32Array([0, 1, 0])])[0].length, 2);
assert.equal(trimmed([new Float32Array(3), new Float32Array(3)])[1].length, 0);
console.log("clips.check ok");
