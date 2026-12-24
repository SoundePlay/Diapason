export type SideWire = [from: AudioNode | "input", to: AudioNode, inputIndex: number];
export type Chain = { first: AudioNode; last: AudioNode; side?: SideWire[] };

export interface StripHost {
  readonly ctx: BaseAudioContext;
  readonly channels: number;
  ramp(param: AudioParam, value: number): void;
}

export interface StripModule<S> {
  chain: Chain;
  keyInput?: GainNode;
  update(settings: S): void;
  reductionDb?(band: number): number;
}

export type ModuleFactory<S> = (host: StripHost, settings: S) => StripModule<S>;

export const single = (node: AudioNode): Chain => ({ first: node, last: node });

export function createFilter(ctx: BaseAudioContext, type: BiquadFilterType, q?: number) {
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  if (q !== undefined) filter.Q.value = q;
  return filter;
}

export function createWorklet(host: StripHost, name: string, processorOptions: object, numberOfInputs = 1) {
  return new AudioWorkletNode(host.ctx, name, {
    numberOfInputs,
    outputChannelCount: [host.channels],
    channelCount: host.channels,
    channelCountMode: "explicit",
    processorOptions,
  });
}

export function createKeyedWorklet(host: StripHost, name: string, processorOptions: object) {
  const node = createWorklet(host, name, processorOptions, 2);
  const keyInput = host.ctx.createGain();
  keyInput.connect(node, 0, 1);
  return { node, keyInput };
}

export function chainFilters(filters: BiquadFilterNode[]) {
  filters.reduce((a, b) => (a.connect(b), b));
  return { first: filters[0], last: filters[filters.length - 1] };
}

export function meterReduction(node: AudioWorkletNode) {
  let reduction = 0;
  node.port.onmessage = (e: MessageEvent<number>) => (reduction = e.data);
  return () => reduction;
}
