import assert from "node:assert/strict";
import { INITIAL_MIX } from "../challenges";
import { readSettings } from "./settings";

const file = (mix: unknown, app = "diapason") => JSON.stringify({ app, mix });
const read = (mix: unknown) => readSettings(file(mix), INITIAL_MIX);

assert.deepEqual(read(INITIAL_MIX), { ...INITIAL_MIX, afl: false, listen: null, channels: INITIAL_MIX.channels.map((c) => ({ ...c, stereo: undefined })) });
assert.throws(() => readSettings("salut", INITIAL_MIX), /pas un réglage/);
assert.throws(() => readSettings(file(INITIAL_MIX, "autre"), INITIAL_MIX), /pas un réglage/);
assert.throws(() => read({ ...INITIAL_MIX, channels: [] }), /d'autres pistes/);

const odd = structuredClone(INITIAL_MIX);
odd.channels[0].route = "zz" as never;
odd.channels[0].sends = [900, -900, -60, -60];
odd.channels[0].strip.comp.model = "x" as never;
odd.channels[0].strip.trimDb = 900;
odd.fx[0].type = "x" as never;
odd.fx[2].params.feedback = -5;
const safe = readSettings(file(odd).replace('"pan":0', '"pan":1e999'), INITIAL_MIX);
assert.equal(safe.channels[0].route, "g1");
assert.deepEqual(safe.channels[0].sends, [30, -90, -60, -60]);
assert.equal(safe.channels[0].strip.comp.model, "standard");
assert.equal(safe.channels[0].strip.trimDb, 30);
assert.equal(safe.channels[0].strip.pan, 0);
assert.equal(safe.fx[0].type, "hall");
assert.equal(safe.fx[2].params.feedback, 0);
