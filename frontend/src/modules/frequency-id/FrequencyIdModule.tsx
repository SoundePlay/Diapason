import { Headphones, Volume2 } from "lucide-react";
import type { FrequencyIdAnswer, FrequencyIdParams } from "../../api/types";
import type { AudioEngine } from "../../audio/AudioEngine";
import { useAudioEngine } from "../../audio/useAudioEngine";
import { ExercisePage } from "../../components/ExercisePage";
import { Feedback } from "../../components/Feedback";
import { PanelButton } from "../../components/PanelButton";
import { QCM } from "../../components/QCM";
import { Waveform } from "../../components/Waveform";
import { Rounds } from "../shared/Rounds";
import { useExercise } from "../shared/useExercise";
import { FrequencySlider } from "./FrequencySlider";
import { useProbeComparison } from "./useProbeComparison";

const WAVE_HEIGHTS = [28, 52, 38, 68, 82, 58, 92, 72, 48, 62, 34, 78, 88, 52, 42, 68, 58, 32, 48, 72, 82, 38, 28, 52];

function FrequencyRound({ engine, onNext }: { engine: AudioEngine; onNext: () => void }) {
  const { exercise, result, submit } = useExercise<"frequency-id", FrequencyIdParams>("frequency-id");
  const params = exercise.params!;
  const { probeFreq, listening, listen, tune, stop } = useProbeComparison(engine, params);
  const bySlider = params.answerMode === "slider";

  function answer(value: FrequencyIdAnswer) {
    stop();
    submit(value);
  }

  return (
    <ExercisePage moduleId="frequency-id" crumb="Module 5 · Ear training EQ" title={exercise.prompt}>
      <p className="exercise-sub">
        Écoute la référence, puis balaye ta sonde jusqu'à retrouver la même zone avant de valider.
      </p>

      <div className="game-panel">
        <Waveform heights={WAVE_HEIGHTS} live={!!listening} />

        <div className="panel-row">
          <PanelButton active={listening === "reference"} icon={Volume2} label="Écouter la référence" onClick={() => void listen("reference")} />
          {bySlider && <PanelButton active={listening === "probe"} icon={Headphones} label="Écouter ta zone" onClick={() => void listen("probe")} />}
        </div>

        {bySlider && <FrequencySlider valueHz={probeFreq} onChange={tune} />}
      </div>

      {!result && params.answerMode === "qcm" && exercise.options && <QCM options={exercise.options} onSubmit={([optionId]) => answer({ optionId })} />}

      {!result && bySlider && (
        <button type="button" className="submit" onClick={() => answer({ frequencyHz: probeFreq })}>
          Valider ma réponse
        </button>
      )}

      {result && <Feedback correct={result.correct} score={result.score} explanation={result.explanation} onNext={onNext} />}
    </ExercisePage>
  );
}

export function FrequencyIdModule() {
  const engine = useAudioEngine();
  return <Rounds>{(next) => <FrequencyRound engine={engine} onNext={next} />}</Rounds>;
}
