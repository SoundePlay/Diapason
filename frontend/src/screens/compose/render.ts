import { STEPS_PER_BEAT, firstBar, stepSeconds, type Grid, type ScoreNote } from "../../audio/hum/rhythm";
import { RATE } from "../../audio/master";

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

function note(ctx: OfflineAudioContext, out: AudioNode, n: ScoreNote, start: number, end: number) {
  const osc = new OscillatorNode(ctx, { type: "triangle", frequency: hz(n.midi) });
  const env = new GainNode(ctx, { gain: 0 });
  const peak = n.velocity / 127;
  env.gain.setValueAtTime(0, start);
  env.gain.linearRampToValueAtTime(peak, start + 0.01);
  env.gain.setTargetAtTime(peak * 0.6, start + 0.01, 0.15);
  env.gain.setTargetAtTime(0, end, 0.04);
  osc.connect(env).connect(out);
  osc.start(start);
  osc.stop(end + 0.3);
}

function click(ctx: OfflineAudioContext, out: AudioNode, at: number, downbeat: boolean) {
  const osc = new OscillatorNode(ctx, { frequency: downbeat ? 1760 : 1320 });
  const env = new GainNode(ctx, { gain: 0 });
  env.gain.setValueAtTime(downbeat ? 0.5 : 0.3, at);
  env.gain.setTargetAtTime(0, at, 0.01);
  osc.connect(env).connect(out);
  osc.start(at);
  osc.stop(at + 0.06);
}

export async function renderNotes(score: ScoreNote[], { bpm, origin }: Grid, length: number) {
  const ctx = new OfflineAudioContext(2, length, RATE);
  const out = new GainNode(ctx, { gain: 0.35 });
  out.connect(ctx.destination);
  const step = stepSeconds(bpm);
  const time = (s: number) => origin + s * step;
  const seconds = length / RATE;
  for (const n of score) if (time(n.step) >= 0 && time(n.step) < seconds) note(ctx, out, n, time(n.step), time(n.step + n.steps));
  const from = firstBar(score);
  for (let s = from; time(s) < seconds; s += STEPS_PER_BEAT) if (time(s) >= 0) click(ctx, out, time(s), (s - from) % (STEPS_PER_BEAT * 4) === 0);
  const rendered = await ctx.startRendering();
  return [0, 1].map((c) => rendered.getChannelData(c));
}

export const mix = (a: Float32Array[], b: Float32Array[]) => a.map((ch, c) => ch.map((v, i) => 0.7 * v + b[c][i]));
