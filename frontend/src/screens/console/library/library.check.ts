import assert from "node:assert/strict";
import { multiBands } from "../../../audio/strip/compressor";
import { DEFAULT_STRIP } from "../../../audio/strip/state";
import { DEQ_KNOBS, moduleKnobs } from "../knobSpecs";
import { revive } from "../store";
import { FX_LIBRARY } from "./presets";

const within = (specs: { key: string; min: number; max: number }[], values: object, name: string) =>
  specs.forEach((s) => {
    const v = (values as Record<string, number>)[s.key];
    assert.ok(v >= s.min && v <= s.max, `${name} : ${s.key} = ${v}`);
  });

for (const { presets } of FX_LIBRARY)
  for (const preset of presets) {
    if (!("insert" in preset)) continue;
    if ("deq" in preset.insert) preset.insert.deq.bands.forEach((band) => within(DEQ_KNOBS, band, preset.name));
    else within(moduleKnobs("multi", preset.insert.multi), preset.insert.multi, preset.name);
  }

assert.equal(multiBands(DEFAULT_STRIP.multi).length, 3);
assert.equal(multiBands({ ...DEFAULT_STRIP.multi, four: true }).length, 4);

const old = { deq: { on: true, bands: [{ ...DEFAULT_STRIP.deq.bands[0], freqHz: 500 }, DEFAULT_STRIP.deq.bands[1]] } };
const revived = revive(old, DEFAULT_STRIP);
assert.equal(revived.deq.bands.length, 4);
assert.equal(revived.deq.bands[0].freqHz, 500);

let Sub!: new () => { process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean };
Object.assign(globalThis, {
  sampleRate: 48000,
  AudioWorkletProcessor: class {},
  registerProcessor: (_: string, processor: typeof Sub) => (Sub = processor),
});
await import("../../../audio/worklets/sub.js" as string);
const input = Float32Array.from({ length: 48000 }, (_, i) => Math.sin((2 * Math.PI * 100 * i) / 48000));
const output = new Float32Array(48000);
new Sub().process([[input]], [[output]]);
const power = (hz: number) => {
  let re = 0;
  let im = 0;
  for (let i = 4800; i < output.length; i++) {
    re += output[i] * Math.cos((2 * Math.PI * hz * i) / 48000);
    im += output[i] * Math.sin((2 * Math.PI * hz * i) / 48000);
  }
  return Math.hypot(re, im);
};
assert.ok(power(50) > 5 * power(100), "le sub doit sonner une octave plus bas");

console.log("library.check ok");
