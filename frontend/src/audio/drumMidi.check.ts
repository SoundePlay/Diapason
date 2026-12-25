import assert from "node:assert/strict";
import { withMotif } from "./drumGrid";
import { drumMidi, isRhythm, readDrumMidi, withRhythm } from "./drumMidi";

const rock = { bars: 1, rows: withMotif("Rock") };
const hits = (rows: { steps: boolean[] }[]) => rows.map((r) => r.steps.map(Number).join(""));
const read = readDrumMidi(drumMidi(rock, 96));
assert.equal(read.cut, false);
assert.equal(read.rhythm.bars, 1);
assert.ok(isRhythm(read.rhythm));
assert.deepEqual(hits(read.rhythm.rows), hits(rock.rows));

const track = (events: number[]) => [0x4d, 0x54, 0x72, 0x6b, 0, 0, 0, events.length, ...events];
const file = (events: number[]) => new Uint8Array([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0, 96, ...track(events)]);
const loop = readDrumMidi(file([0x83, 0x00, 0x90, 40, 90, 24, 40, 0, 0x8c, 0x68, 43, 90, 0, 0xff, 0x2f, 0]));
assert.equal(loop.rhythm.rows[1].key, 40);
assert.ok(loop.rhythm.rows[1].steps[0], "starts on the first bar, running status");
assert.equal(loop.cut, true);
assert.equal(loop.rhythm.rows[5].key, 45);

const applied = withRhythm({ bars: 2, rows: rock.rows.map((r) => ({ ...r, tune: 3 })) }, loop.rhythm);
assert.equal(applied.bars, 2);
assert.equal(applied.rows[1].key, 40);
assert.equal(applied.rows[0].key, 36);
assert.equal(applied.rows[0].tune, 3);

assert.throws(() => readDrumMidi(new Uint8Array([1, 2, 3])), /MIDI/);
assert.throws(() => readDrumMidi(file([0, 0xff, 0x2f, 0])), /batterie/);
console.log("drumMidi.check ok");
