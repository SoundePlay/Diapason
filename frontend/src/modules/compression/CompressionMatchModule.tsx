import { COMPRESSION_START } from "../../api/startSettings";
import type { CompressionMatchParams, CompressorAnswer } from "../../api/types";
import { CompressedVoice } from "../../audio/voices";
import { MatchExercise, type MatchConfig } from "../shared/MatchExercise";
import { ParamSliders, type SliderSpec } from "../shared/ParamSliders";

const ms = (sec: number) => `${Math.round(sec * 1000)} ms`;

const CONFIG: MatchConfig<"compression-match", CompressionMatchParams, CompressorAnswer, CompressedVoice> = {
  moduleId: "compression-match",
  crumb: "Module 7 · Pratique de la compression",
  initial: () => COMPRESSION_START,
  target: (params) => params.targetParams,
  createVoice: (ctx, loop, value) => new CompressedVoice(ctx, loop, value),
  untouched: (value) => value === COMPRESSION_START,
  describe: (c) => `seuil ${c.thresholdDb} dB, ratio ${c.ratio}:1, attaque ${ms(c.attackSec)}, release ${ms(c.releaseSec)}`,
  toAnswer: (value) => value,
  fromAnswer: (answer) => answer,
};

const sliders = (p: CompressionMatchParams): SliderSpec<keyof CompressorAnswer>[] => [
  { key: "thresholdDb", min: p.thresholdDbMin, max: p.thresholdDbMax, step: 0.5, text: (v) => `Threshold: ${v.toFixed(1)} dB` },
  { key: "ratio", min: p.ratioMin, max: p.ratioMax, step: 0.5, text: (v) => `Ratio: ${v.toFixed(1)}:1` },
  { key: "attackSec", min: p.attackSecMin, max: p.attackSecMax, step: 0.001, text: (v) => `Attack: ${ms(v)}` },
  { key: "releaseSec", min: p.releaseSecMin, max: p.releaseSecMax, step: 0.01, text: (v) => `Release: ${ms(v)}` },
];

export function CompressionMatchModule() {
  return (
    <MatchExercise config={CONFIG}>
      {(value, params, change) => (
        <ParamSliders specs={sliders(params)} values={value} onChange={(key, v) => change({ ...value, [key]: v }, (voice) => voice.setParams({ [key]: v }))} />
      )}
    </MatchExercise>
  );
}
