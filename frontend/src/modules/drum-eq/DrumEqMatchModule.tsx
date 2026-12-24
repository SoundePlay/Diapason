import type { DrumEqMatchParams } from "../../api/types";
import { MultiBandVoice } from "../../audio/voices";
import { MatchExercise, type MatchConfig } from "../shared/MatchExercise";
import { EqBandSliders } from "./EqBandSliders";

const OUTPUT_GAIN = 0.45;

const CONFIG: MatchConfig<"drum-eq-match", DrumEqMatchParams, number[], MultiBandVoice> = {
  moduleId: "drum-eq-match",
  crumb: "Module 6 · Égalisation d'une batterie",
  initial: (params) => params.userBands.map(() => 0),
  target: (params) => params.targetCurve.map((b) => b.gainDb),
  createVoice: (ctx, loop, gains, params) => new MultiBandVoice(ctx, loop, params.userBands, gains, OUTPUT_GAIN),
  untouched: (gains) => gains.every((g) => g === 0),
  describe: (gains) => `${gains.map((g) => `${g > 0 ? "+" : ""}${g}`).join(" / ")} dB`,
  toAnswer: (gains, params) => ({ bands: params.userBands.map((freq, i) => ({ freq, gainDb: gains[i] })) }),
  fromAnswer: (answer) => answer.bands.map((b) => b.gainDb),
};

export function DrumEqMatchModule() {
  return (
    <MatchExercise config={CONFIG}>
      {(gains, params, change) => (
        <EqBandSliders params={params} gains={gains} onChange={(band, gainDb) => change(gains.map((g, i) => (i === band ? gainDb : g)), (voice) => voice.setBandGain(band, gainDb))} />
      )}
    </MatchExercise>
  );
}
