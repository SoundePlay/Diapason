import { impulse } from "./impulse";
import type { Rack } from "./Rack";
import type { FxType } from "./types";

export type Live = Partial<Record<"preDelay" | "damp" | "rate" | "depth", AudioParam>> & {
  time?: AudioParam[];
  feedback?: AudioParam[];
  convolver?: ConvolverNode;
};

type Builder = (rack: Rack, input: GainNode, output: AudioNode) => Live;

const reverb = (type: FxType, decaySec: number): Builder => (rack, input, output) => {
  const preDelay = rack.delay(0.5);
  const convolver = rack.convolver();
  convolver.buffer = impulse(rack.ctx, type, decaySec);
  const damp = rack.filter("lowpass");
  input.connect(preDelay).connect(convolver).connect(damp).connect(output);
  return { preDelay: preDelay.delayTime, damp: damp.frequency, convolver };
};

const echo: Builder = (rack, input, output) => {
  const delay = rack.delay(2);
  const feedback = rack.gain();
  const damp = rack.filter("lowpass");
  input.connect(delay).connect(damp).connect(output);
  damp.connect(feedback).connect(delay);
  return { time: [delay.delayTime], feedback: [feedback.gain], damp: damp.frequency };
};

const pingpong: Builder = (rack, input, output) => {
  const mono = rack.gain();
  mono.channelCount = 1;
  mono.channelCountMode = "explicit";
  const left = rack.delay(2);
  const right = rack.delay(2);
  const feedback = rack.gain();
  const damp = rack.filter("lowpass");
  const merger = rack.stereoMerger();
  input.connect(mono).connect(damp).connect(left);
  left.connect(merger, 0, 0);
  left.connect(right).connect(merger, 0, 1);
  right.connect(feedback).connect(left);
  merger.connect(output);
  return { time: [left.delayTime, right.delayTime], feedback: [feedback.gain], damp: damp.frequency };
};

const phaser: Builder = (rack, input, output) => {
  const lfo = rack.lfo();
  const depth = rack.gain(0);
  const half = rack.gain(0.5);
  let at: AudioNode = input;
  lfo.connect(depth);
  for (let i = 0; i < 4; i++) {
    const stage = rack.filter("allpass");
    stage.frequency.automationRate = "k-rate";
    stage.frequency.value = 900;
    stage.Q.value = 0.6;
    depth.connect(stage.frequency);
    at = at.connect(stage);
  }
  input.connect(half);
  at.connect(half).connect(output);
  return { rate: lfo.frequency, depth: depth.gain };
};

function selfFeedback(rack: Rack, delay: DelayNode) {
  const gain = rack.gain();
  delay.connect(gain).connect(delay);
  return gain.gain;
}

const modulatedDelay = (withFeedback: boolean): Builder => (rack, input, output) => {
  const lfo = rack.lfo();
  const depth = rack.gain(0);
  const inverted = rack.gain(-1);
  const left = rack.delay(0.05);
  const right = rack.delay(0.05);
  const merger = rack.stereoMerger();
  lfo.connect(depth);
  depth.connect(left.delayTime);
  depth.connect(inverted).connect(right.delayTime);
  input.connect(left).connect(merger, 0, 0);
  input.connect(right).connect(merger, 0, 1);
  merger.connect(output);
  const feedback = withFeedback ? [left, right].map((delay) => selfFeedback(rack, delay)) : undefined;
  return { time: [left.delayTime, right.delayTime], rate: lfo.frequency, depth: depth.gain, feedback };
};

const sub: Builder = (rack, input, output) => {
  const divider = rack.worklet("diapason-sub");
  const smooth = rack.filter("lowpass");
  smooth.frequency.value = 120;
  const level = rack.gain(0);
  input.connect(divider).connect(smooth).connect(level).connect(output);
  return { depth: level.gain };
};

export function builderFor(type: FxType, decaySec: number): Builder {
  switch (type) {
    case "sub":
      return sub;
    case "empty":
      return () => ({});
    case "delay":
      return echo;
    case "pingpong":
      return pingpong;
    case "phaser":
      return phaser;
    case "chorus":
      return modulatedDelay(false);
    case "flanger":
      return modulatedDelay(true);
    default:
      return reverb(type, decaySec);
  }
}
