import assert from "node:assert/strict";
import { cut, finish, loudness, measure, PEAK_CEILING_DB, RATE } from "./master";

const sine = (seconds: number, amplitudeDb: number, hz = 1000) =>
  Float32Array.from({ length: seconds * RATE }, (_, i) => 10 ** (amplitudeDb / 20) * Math.sin((2 * Math.PI * hz * i) / RATE));
const near = (actual: number, expected: number, tolerance = 0.1) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} ≠ ${expected}`);

near(loudness([sine(20, -23), sine(20, -23)]), -23);
near(loudness([sine(20, -33), sine(20, -33)]), -33);
const quietThenLoud = Float32Array.from([...sine(10, -66), ...sine(10, -23)]);
near(loudness([quietThenLoud, quietThenLoud]), -23, 0.2);
assert.equal(loudness([new Float32Array(RATE * 2)]), -Infinity);

const tone = [sine(10, -30), sine(10, -30)];
const streaming = finish(tone, { fadeIn: 0, fadeOut: 0, target: -14 });
near(streaming.lufs, -14);
near(measure(streaming.channels).lufs, -14);
assert.equal(streaming.capped, false);

const loud = finish([sine(10, -3)], { fadeIn: 0, fadeOut: 0, target: -2 });
assert.equal(loud.capped, true);
near(measure(loud.channels).peakDb, PEAK_CEILING_DB, 0.01);

const faded = finish(tone, { fadeIn: 1, fadeOut: 2, target: null });
assert.equal(Math.abs(faded.channels[0][0]), 0);
assert.ok(Math.abs(faded.channels[0][RATE / 2]) <= 0.5 * 10 ** (-30 / 20) + 1e-6);
assert.equal(Math.abs(faded.channels[0][faded.channels[0].length - 1]), 0);
near(measure(faded.channels.map((c) => c.subarray(RATE, 8 * RATE))).lufs, -30);
assert.equal(tone[0][RATE / 2], sine(1, -30)[RATE / 2]);

assert.equal(cut(tone, 2, 5)[0].length, 3 * RATE);
