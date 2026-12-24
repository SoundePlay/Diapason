import { dbToGain } from "../levels";
import { single, type ModuleFactory } from "./module";
import type { StripState } from "./state";

function saturationCurve(driveDb: number) {
  const drive = dbToGain(driveDb);
  return Float32Array.from({ length: 2049 }, (_, i) => Math.tanh(drive * (i / 1024 - 1)) / Math.sqrt(drive));
}

export const sat: ModuleFactory<StripState["sat"]> = (host) => {
  const shaper = host.ctx.createWaveShaper();
  shaper.oversample = "2x";
  const output = host.ctx.createGain();
  shaper.connect(output);
  let driveDb = NaN;
  return {
    chain: { first: shaper, last: output },
    update(next) {
      host.ramp(output.gain, dbToGain(next.outDb));
      if (next.driveDb !== driveDb) shaper.curve = saturationCurve((driveDb = next.driveDb));
    },
  };
};

export const trem: ModuleFactory<StripState["trem"]> = (host) => {
  const amp = host.ctx.createGain();
  const lfo = host.ctx.createOscillator();
  const depth = host.ctx.createGain();
  depth.gain.value = 0;
  lfo.connect(depth).connect(amp.gain);
  lfo.start();
  return {
    chain: single(amp),
    update(next) {
      host.ramp(lfo.frequency, next.rateHz);
      host.ramp(depth.gain, next.depth / 2);
      host.ramp(amp.gain, 1 - next.depth / 2);
    },
  };
};
