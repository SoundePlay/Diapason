import type { Answers } from "../api/grading";
import type { ExtractParams } from "../audio/extracts";
import { ExercisePage } from "../components/ExercisePage";
import { Feedback } from "../components/Feedback";
import { QCM } from "../components/QCM";
import { SamplePlayer } from "../components/SamplePlayer";
import { Waveform } from "../components/Waveform";
import { Rounds } from "./shared/Rounds";
import { useExercise } from "./shared/useExercise";

type SampleModule = "choir-tessitura" | "instrument-recognition" | "instrument-role" | "presence-detection";

interface SampleBasedModuleProps<K extends SampleModule> {
  moduleId: K;
  crumb: string;
  multiple: boolean;
  buildAnswer: (selectedIds: string[]) => Answers[K];
}

const WAVE_HEIGHTS = [40, 65, 30, 72, 50, 85, 45, 60, 35, 78, 55, 42, 68, 32, 58, 48];

function SampleRound<K extends SampleModule>({ moduleId, crumb, multiple, buildAnswer, onNext }: SampleBasedModuleProps<K> & { onNext: () => void }) {
  const { exercise, result, submit } = useExercise(moduleId);

  return (
    <ExercisePage moduleId={moduleId} crumb={crumb} title={exercise.prompt}>
      {(exercise.audioUrl || exercise.params != null) && (
        <div className="game-panel">
          <Waveform heights={WAVE_HEIGHTS} />
          <SamplePlayer url={exercise.audioUrl} params={exercise.params as ExtractParams | undefined} />
        </div>
      )}

      {!result && exercise.options && <QCM options={exercise.options} multiple={multiple} onSubmit={(ids) => submit(buildAnswer(ids))} />}

      {result && <Feedback correct={result.correct} score={result.score} explanation={result.explanation} onNext={onNext} />}
    </ExercisePage>
  );
}

export function SampleBasedModule<K extends SampleModule>(props: SampleBasedModuleProps<K>) {
  return <Rounds>{(next) => <SampleRound {...props} onNext={next} />}</Rounds>;
}
