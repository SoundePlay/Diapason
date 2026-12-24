import { chainFilters, createFilter, single, type ModuleFactory } from "./module";
import { GEQ_FREQS, type StripState } from "./state";

const GEQ_Q = 4.32;

export const hpf: ModuleFactory<StripState["hpf"]> = (host) => {
  const filter = createFilter(host.ctx, "highpass", 0.707);
  return { chain: single(filter), update: ({ freqHz }) => host.ramp(filter.frequency, freqHz) };
};

export const lpf: ModuleFactory<StripState["lpf"]> = (host) => {
  const filter = createFilter(host.ctx, "lowpass", -3.01);
  return { chain: single(filter), update: ({ freqHz }) => host.ramp(filter.frequency, freqHz) };
};

export const delay: ModuleFactory<StripState["delay"]> = (host) => {
  const node = host.ctx.createDelay(0.2);
  return { chain: single(node), update: ({ ms }) => host.ramp(node.delayTime, ms / 1000) };
};

export const eq: ModuleFactory<StripState["eq"]> = (host, settings) => {
  const filters = settings.bands.map(() => host.ctx.createBiquadFilter());
  return {
    chain: chainFilters(filters),
    update: ({ bands }) =>
      bands.forEach((band, i) => {
        const filter = filters[i];
        if (filter.type !== band.type) filter.type = band.type;
        host.ramp(filter.frequency, band.freqHz);
        host.ramp(filter.gain, band.gainDb);
        host.ramp(filter.Q, band.q);
      }),
  };
};

export const geq: ModuleFactory<StripState["geq"]> = (host) => {
  const input = host.ctx.createGain();
  const output = host.ctx.createGain();
  input.connect(output);
  const bands: (BiquadFilterNode | undefined)[] = [];
  let last: AudioNode = input;

  function insertBand(i: number) {
    const band = createFilter(host.ctx, "peaking", GEQ_Q);
    band.frequency.value = GEQ_FREQS[i];
    last.disconnect(output);
    last.connect(band).connect(output);
    last = band;
    return band;
  }

  return {
    chain: { first: input, last: output },
    update: ({ gainsDb }) =>
      gainsDb.forEach((gainDb, i) => {
        if (!bands[i] && !gainDb) return;
        bands[i] ??= insertBand(i);
        host.ramp(bands[i].gain, gainDb);
      }),
  };
};
