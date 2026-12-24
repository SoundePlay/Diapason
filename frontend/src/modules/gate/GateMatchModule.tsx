import { GATE_START } from "../../api/startSettings";
import type { GateAnswer, GateMatchParams } from "../../api/types";
import { GatedVoice } from "../../audio/voices";
import { MatchExercise, type MatchConfig } from "../shared/MatchExercise";
import { ParamSliders, type SliderSpec } from "../shared/ParamSliders";

const ms = (sec: number) => `${Math.round(sec * 1000)} ms`;

const CONFIG: MatchConfig<"gate-match", GateMatchParams, GateAnswer, GatedVoice> = {
  moduleId: "gate-match",
  crumb: "Module 8 · Pratique du gate",
  initial: () => GATE_START,
  target: (params) => params.targetParams,
  createVoice: (ctx, loop, value) => new GatedVoice(ctx, loop, value),
  untouched: (value) => value === GATE_START,
  describe: (g) => `seuil ${g.thresholdDb} dB, attaque ${ms(g.attackSec)}, hold ${ms(g.holdSec)}, release ${ms(g.releaseSec)}`,
  toAnswer: (value) => value,
  fromAnswer: (answer) => answer,
};

const sliders = (p: GateMatchParams): SliderSpec<keyof GateAnswer>[] => [
  { key: "thresholdDb", min: p.thresholdDbMin, max: p.thresholdDbMax, step: 0.5, text: (v) => `Threshold: ${v.toFixed(1)} dB` },
  { key: "attackSec", min: p.attackSecMin, max: p.attackSecMax, step: 0.001, text: (v) => `Attack: ${ms(v)}` },
  { key: "holdSec", min: p.holdSecMin, max: p.holdSecMax, step: 0.01, text: (v) => `Hold: ${ms(v)}` },
  { key: "releaseSec", min: p.releaseSecMin, max: p.releaseSecMax, step: 0.01, text: (v) => `Release: ${ms(v)}` },
];

export function GateMatchModule() {
  return (
    <MatchExercise config={CONFIG}>
      {(value, params, change) => (
        <ParamSliders specs={sliders(params)} values={value} onChange={(key, v) => change({ ...value, [key]: v }, (voice) => voice.setParams({ [key]: v }))} />
      )}
    </MatchExercise>
  );
}
