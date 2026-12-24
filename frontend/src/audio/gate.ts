export interface GateParams {
  thresholdDb: number;
  attackSec: number;
  holdSec: number;
  releaseSec: number;
  rangeDb?: number;
}

export interface Gate {
  node: AudioNode;
  set(params: Partial<GateParams>): void;
  readonly openness: number;
}

export function createGate(ctx: BaseAudioContext, initial: GateParams, channels = 1): Gate {
  const node = new AudioWorkletNode(ctx, "diapason-gate", {
    numberOfInputs: 2,
    numberOfOutputs: 1,
    outputChannelCount: [channels],
    channelCount: channels,
    channelCountMode: "explicit",
    processorOptions: { ...initial },
  });
  let openness = 0;
  node.port.onmessage = (e: MessageEvent<number>) => (openness = e.data);
  return {
    node,
    set: (params) => node.port.postMessage(params),
    get openness() {
      return openness;
    },
  };
}
