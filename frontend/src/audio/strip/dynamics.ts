import { createGate } from "../gate";
import { dbToGain } from "../levels";
import { compModel, multiBands } from "./compressor";
import { createFilter, createKeyedWorklet, createWorklet, chainFilters, meterReduction, single, type ModuleFactory, type SideWire, type StripHost } from "./module";
import type { DynBandState, MultiState, StripState } from "./state";

export const gate: ModuleFactory<StripState["gate"]> = (host, settings) => {
  const gateNode = createGate(host.ctx, settings, host.channels);
  const keyHpf = createFilter(host.ctx, "highpass");
  const keyLpf = createFilter(host.ctx, "lowpass");
  keyHpf.connect(keyLpf);
  return {
    chain: { first: gateNode.node, last: gateNode.node, side: [["input", keyHpf, 0], [keyLpf, gateNode.node, 1]] },
    update({ thresholdDb, attackSec, holdSec, releaseSec, rangeDb, keyHpfHz, keyLpfHz }) {
      gateNode.set({ thresholdDb, attackSec, holdSec, releaseSec, rangeDb });
      host.ramp(keyHpf.frequency, keyHpfHz);
      host.ramp(keyLpf.frequency, keyLpfHz);
    },
    reductionDb: () => 20 * Math.log10(Math.max(gateNode.openness, 0.001)),
  };
};

export const trans: ModuleFactory<StripState["trans"]> = (host, settings) => {
  const node = createWorklet(host, "diapason-trans", settings);
  return { chain: single(node), update: (next) => node.port.postMessage(next) };
};

const detectorOptions = (band: DynBandState) => ({ thresholdDb: band.thresholdDb, rangeDb: band.on ? band.rangeDb : 0 });

function createDynamicBand(host: StripHost, settings: DynBandState) {
  const peak = createFilter(host.ctx, "peaking");
  peak.gain.automationRate = "k-rate";
  peak.gain.value = 0;
  const sidechain = createFilter(host.ctx, "bandpass");
  const detector = new AudioWorkletNode(host.ctx, "diapason-dyneq", { outputChannelCount: [1], processorOptions: detectorOptions(settings) });
  sidechain.connect(detector).connect(peak.gain);
  return { peak, sidechain, detector, reductionDb: meterReduction(detector) };
}

export const deq: ModuleFactory<StripState["deq"]> = (host, settings) => {
  const bands = settings.bands.map((band) => createDynamicBand(host, band));
  return {
    chain: { ...chainFilters(bands.map((b) => b.peak)), side: bands.map((b): SideWire => ["input", b.sidechain, 0]) },
    update: (next) =>
      next.bands.forEach((band, i) => {
        const { peak, sidechain, detector } = bands[i];
        for (const filter of [peak, sidechain]) {
          host.ramp(filter.frequency, band.freqHz);
          host.ramp(filter.Q, band.q);
        }
        detector.port.postMessage(detectorOptions(band));
      }),
    reductionDb: (i) => bands[i].reductionDb(),
  };
};

export const comp: ModuleFactory<StripState["comp"]> = (host, settings) => {
  const { node, keyInput } = createKeyedWorklet(host, "diapason-comp", compModel(settings));
  return {
    chain: single(node),
    keyInput,
    update: (next) => node.port.postMessage(compModel(next)),
    reductionDb: meterReduction(node),
  };
};

export const duck: ModuleFactory<StripState["duck"]> = (host, settings) => {
  const options = (s: StripState["duck"]) => ({ ...s, keyed: s.key >= 0 });
  const { node, keyInput } = createKeyedWorklet(host, "diapason-duck", options(settings));
  return {
    chain: single(node),
    keyInput,
    update: (next) => node.port.postMessage(options(next)),
    reductionDb: meterReduction(node),
  };
};

function createCrossover(ctx: BaseAudioContext, four: boolean) {
  const lowpass = () => createFilter(ctx, "lowpass", -3.01);
  const highpass = () => createFilter(ctx, "highpass", -3.01);
  const allpass = () => createFilter(ctx, "allpass", 0.7071);
  const low = [lowpass(), lowpass(), allpass()];
  const mid = [highpass(), highpass(), lowpass(), lowpass()];
  const high = [highpass(), highpass()];
  const atLowHz = [low[0], low[1], mid[0], mid[1]];
  if (!four) return { paths: [low, mid, high], atLowHz, atMidHz: [], atHighHz: [low[2], mid[2], mid[3], ...high] };
  const upperMid = [highpass(), highpass(), lowpass(), lowpass()];
  low.push(allpass());
  mid.push(allpass());
  const top = [highpass(), highpass()];
  return {
    paths: [low, mid, upperMid, [...top, ...high]],
    atLowHz,
    atMidHz: [low[3], mid[2], mid[3], upperMid[0], upperMid[1], ...top],
    atHighHz: [low[2], mid[4], upperMid[2], upperMid[3], ...high],
  };
}

export const multi: ModuleFactory<MultiState> = (host, settings) => {
  const input = host.ctx.createGain();
  const sum = host.ctx.createGain();
  const build = (from: MultiState) => {
    const crossover = createCrossover(host.ctx, from.four);
    const comps = multiBands(from).map((options) => createWorklet(host, "diapason-comp", options));
    crossover.paths.forEach((filters, i) => {
      filters.reduce<AudioNode>((at, f) => at.connect(f), input).connect(comps[i]).connect(sum);
    });
    return { four: from.four, crossover, comps, reductions: comps.map(meterReduction) };
  };
  let bands = build(settings);
  return {
    chain: { first: input, last: sum },
    update(next) {
      if (next.four !== bands.four) {
        input.disconnect();
        bands.comps.forEach((c) => c.disconnect());
        bands = build(next);
      }
      const { crossover, comps } = bands;
      crossover.atLowHz.forEach((f) => host.ramp(f.frequency, next.lowHz));
      crossover.atMidHz.forEach((f) => host.ramp(f.frequency, next.midHz));
      crossover.atHighHz.forEach((f) => host.ramp(f.frequency, next.highHz));
      multiBands(next).forEach((options, i) => comps[i].port.postMessage(options));
    },
    reductionDb: (i) => bands.reductions[i]?.() ?? 0,
  };
};

const limiterMakeupCancelDb = (thresholdDb: number, ratio: number) => 0.6 * thresholdDb * (1 - 1 / ratio);

function clipCurve(ceilingDb: number) {
  const ceiling = dbToGain(ceilingDb);
  return Float32Array.from({ length: 4097 }, (_, i) => Math.max(-ceiling, Math.min(ceiling, i / 2048 - 1)));
}

export const limiter: ModuleFactory<StripState["limiter"]> = (host) => {
  const compressor = host.ctx.createDynamicsCompressor();
  compressor.knee.value = 0;
  compressor.ratio.value = 20;
  compressor.attack.value = 0;
  const gain = host.ctx.createGain();
  const clip = host.ctx.createWaveShaper();
  compressor.connect(gain).connect(clip);
  let clipCeilingDb = NaN;
  return {
    chain: { first: compressor, last: clip },
    update({ ceilingDb, releaseSec }) {
      host.ramp(compressor.threshold, ceilingDb);
      host.ramp(compressor.release, releaseSec);
      host.ramp(gain.gain, dbToGain(limiterMakeupCancelDb(ceilingDb, 20)));
      if (ceilingDb !== clipCeilingDb) clip.curve = clipCurve((clipCeilingDb = ceilingDb));
    },
    reductionDb: () => compressor.reduction,
  };
};
