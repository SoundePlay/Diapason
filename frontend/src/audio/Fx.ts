// Send effects, like the SQ6's stereo FX engines: each channel sends a
// post-fader copy to an engine, and the engine's 100 % wet output comes back
// on its own return fader. Reverbs are convolutions with synthesized impulse
// responses (stereo decorrelated noise shaped by an envelope).

export type FxType = "hall" | "plate" | "room" | "gated" | "delay" | "pingpong" | "chorus" | "flanger";

export interface FxParams {
  /** Reverb decay (RT60) or, for the gated reverb, the gate time. */
  decaySec: number;
  preDelayMs: number;
  /** Low-pass on the effect output (reverbs, delays): darker tail when lower. */
  dampHz: number;
  timeMs: number;
  /** Delay / flanger feedback, 0..0.95. */
  feedback: number;
  rateHz: number;
  /** Modulation depth, 0..1. */
  depth: number;
}

export const FX_TYPES: Record<FxType, { label: string; params: (keyof FxParams)[]; defaults: FxParams }> = {
  hall: { label: "Reverb Hall", params: ["decaySec", "preDelayMs", "dampHz"], defaults: p({ decaySec: 2.4, preDelayMs: 30, dampHz: 6000 }) },
  plate: { label: "Reverb Plate", params: ["decaySec", "preDelayMs", "dampHz"], defaults: p({ decaySec: 1.6, preDelayMs: 10, dampHz: 9000 }) },
  room: { label: "Reverb Room", params: ["decaySec", "preDelayMs", "dampHz"], defaults: p({ decaySec: 0.7, preDelayMs: 5, dampHz: 5000 }) },
  gated: { label: "Gated Reverb", params: ["decaySec", "preDelayMs", "dampHz"], defaults: p({ decaySec: 0.35, preDelayMs: 0, dampHz: 8000 }) },
  delay: { label: "Delay", params: ["timeMs", "feedback", "dampHz"], defaults: p({ timeMs: 600, feedback: 0.35, dampHz: 5000 }) },
  pingpong: { label: "Ping-pong", params: ["timeMs", "feedback", "dampHz"], defaults: p({ timeMs: 300, feedback: 0.4, dampHz: 5000 }) },
  chorus: { label: "Chorus", params: ["rateHz", "depth"], defaults: p({ rateHz: 0.8, depth: 0.5 }) },
  flanger: { label: "Flanger", params: ["rateHz", "depth", "feedback"], defaults: p({ rateHz: 0.25, depth: 0.7, feedback: 0.5 }) },
};

function p(v: Partial<FxParams>): FxParams {
  return { decaySec: 1.5, preDelayMs: 0, dampHz: 8000, timeMs: 400, feedback: 0.3, rateHz: 0.5, depth: 0.5, ...v };
}

const IR_CACHE = new Map<string, AudioBuffer>();

/** Stereo impulse response for a reverb type. */
function impulse(ctx: BaseAudioContext, type: FxType, decaySec: number): AudioBuffer {
  const key = `${ctx.sampleRate}:${type}:${decaySec.toFixed(2)}`;
  const hit = IR_CACHE.get(key);
  if (hit) return hit;
  const sr = ctx.sampleRate;
  const gated = type === "gated";
  const len = Math.ceil(sr * (gated ? decaySec + 0.01 : Math.min(decaySec * 1.2, 6)));
  const buf = ctx.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      let env: number;
      if (gated) env = t < decaySec ? 1 : Math.max(0, 1 - (t - decaySec) / 0.01); // flat, then shut
      else {
        env = Math.exp((-6.9 * t) / decaySec); // −60 dB at decaySec
        if (type === "hall") env *= 1 - Math.exp(-t / 0.02); // slow build-up
      }
      d[i] = (Math.random() * 2 - 1) * env;
    }
    if (type === "room") {
      // A few strong early reflections (walls) in the first 40 ms.
      for (const [ms, g] of [[7, 0.9], [13, 0.7], [19, 0.6], [29, 0.45], [37, 0.35]]) {
        const i = Math.round(((ms + ch * 1.7) / 1000) * sr);
        if (i < len) d[i] += (ch ? -g : g);
      }
    }
  }
  // Same loudness whatever the decay: normalize the IR's energy.
  let e = 0;
  for (let ch = 0; ch < 2; ch++) for (const v of buf.getChannelData(ch)) e += v * v;
  const k = 1 / Math.sqrt(e / 2 || 1);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] *= k * 0.5;
  }
  IR_CACHE.set(key, buf);
  if (IR_CACHE.size > 12) IR_CACHE.delete(IR_CACHE.keys().next().value!); // turning Decay would otherwise hoard MBs
  return buf;
}

type Live = Partial<Record<"preDelay" | "damp" | "rate" | "depth", AudioParam>> & { time?: AudioParam[]; fb?: AudioParam[] };
const isReverb = (t: FxType) => t === "hall" || t === "plate" || t === "room" || t === "gated";

/** One FX engine: `input` takes the sends, the wet signal leaves on `output`. */
export class FxEngine {
  readonly input: GainNode;
  private nodes: AudioNode[] = [];
  private oscs: OscillatorNode[] = [];
  private type: FxType | null = null;
  private decay = NaN;
  private live: Live = {};
  private conv: ConvolverNode | null = null;
  private irTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(private ctx: BaseAudioContext, private output: AudioNode) {
    this.input = ctx.createGain();
  }

  apply(type: FxType, prm: FxParams) {
    if (type !== this.type) this.build(type, prm);
    else if (isReverb(type) && prm.decaySec !== this.decay) {
      // Computing a tail is heavy: do it once the knob rests, not on every step.
      this.decay = prm.decaySec;
      clearTimeout(this.irTimer);
      this.irTimer = setTimeout(() => this.conv && (this.conv.buffer = impulse(this.ctx, type, prm.decaySec)), 150);
    }
    const t = this.ctx.currentTime;
    const to = (p: AudioParam | undefined, v: number) => p?.setTargetAtTime(v, t, 0.02);
    const l = this.live;
    to(l.preDelay, prm.preDelayMs / 1000);
    to(l.damp, prm.dampHz);
    to(l.rate, prm.rateHz);
    to(l.depth, prm.depth * (type === "chorus" ? 0.006 : 0.003));
    const time = type === "chorus" ? 0.015 : type === "flanger" ? 0.005 : prm.timeMs / 1000;
    l.time?.forEach((p) => to(p, time));
    l.fb?.forEach((p) => to(p, Math.min(prm.feedback, 0.95)));
  }

  private build(type: FxType, prm: FxParams) {
    this.teardown();
    this.type = type;
    this.decay = prm.decaySec;
    const ctx = this.ctx;
    const keep = <T extends AudioNode>(n: T) => (this.nodes.push(n), n);
    const delay = (max: number) => keep(ctx.createDelay(max));
    const gain = (v = 1) => {
      const g = keep(ctx.createGain());
      g.gain.value = v;
      return g;
    };
    const lowpass = () => {
      const f = keep(ctx.createBiquadFilter());
      f.type = "lowpass";
      return f;
    };

    if (isReverb(type)) {
      const pre = delay(0.5);
      const conv = keep(ctx.createConvolver());
      conv.normalize = false;
      conv.buffer = impulse(ctx, type, prm.decaySec);
      this.conv = conv;
      const damp = lowpass();
      this.input.connect(pre).connect(conv).connect(damp).connect(this.output);
      this.live = { preDelay: pre.delayTime, damp: damp.frequency };
    } else if (type === "delay") {
      const d = delay(2);
      const fb = gain();
      const damp = lowpass();
      this.input.connect(d).connect(damp).connect(this.output);
      damp.connect(fb).connect(d); // each repeat gets darker
      this.live = { time: [d.delayTime], fb: [fb.gain], damp: damp.frequency };
    } else if (type === "pingpong") {
      // L repeat, then R repeat, then back to L…
      const mono = gain();
      mono.channelCount = 1;
      mono.channelCountMode = "explicit";
      const dl = delay(2);
      const dr = delay(2);
      const fb = gain();
      const damp = lowpass();
      const merge = keep(ctx.createChannelMerger(2));
      this.input.connect(mono).connect(damp).connect(dl);
      dl.connect(merge, 0, 0);
      dl.connect(dr).connect(merge, 0, 1);
      dr.connect(fb).connect(dl);
      merge.connect(this.output);
      this.live = { time: [dl.delayTime, dr.delayTime], fb: [fb.gain], damp: damp.frequency };
    } else {
      // Chorus / flanger: two short delays swept by one LFO in opposite phase.
      const lfo = keep(ctx.createOscillator());
      const depth = gain(0);
      const inv = gain(-1);
      const dl = delay(0.05);
      const dr = delay(0.05);
      const merge = keep(ctx.createChannelMerger(2));
      lfo.connect(depth);
      depth.connect(dl.delayTime);
      depth.connect(inv).connect(dr.delayTime);
      this.input.connect(dl).connect(merge, 0, 0);
      this.input.connect(dr).connect(merge, 0, 1);
      merge.connect(this.output);
      this.live = { time: [dl.delayTime, dr.delayTime], rate: lfo.frequency, depth: depth.gain };
      if (type === "flanger") {
        const fl = gain();
        const fr = gain();
        dl.connect(fl).connect(dl);
        dr.connect(fr).connect(dr);
        this.live.fb = [fl.gain, fr.gain];
      }
      lfo.start();
      this.oscs.push(lfo);
    }
  }

  private teardown() {
    clearTimeout(this.irTimer);
    this.conv = null;
    this.input.disconnect();
    this.oscs.forEach((o) => o.stop());
    this.nodes.forEach((n) => n.disconnect());
    this.nodes = [];
    this.oscs = [];
    this.live = {};
  }
}
