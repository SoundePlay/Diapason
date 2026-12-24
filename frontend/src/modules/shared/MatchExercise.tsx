import { useRef, useState, type ReactNode } from "react";
import { Play } from "lucide-react";
import type { Answers } from "../../api/grading";
import { renderDrumLoopBuffer } from "../../audio/drums";
import type { AudioEngine } from "../../audio/AudioEngine";
import { useAudioEngine } from "../../audio/useAudioEngine";
import type { Voice } from "../../audio/voices";
import { ExercisePage } from "../../components/ExercisePage";
import { Feedback } from "../../components/Feedback";
import { PanelButton } from "../../components/PanelButton";
import { Rounds } from "./Rounds";
import { useExercise } from "./useExercise";
import { useVoicePlayer } from "./useVoicePlayer";

type MatchModule = "drum-eq-match" | "compression-match" | "gate-match";
type Side = "yours" | "reference";

export interface MatchConfig<K extends MatchModule, TParams extends { bpm: number }, TValue, V extends Voice> {
  moduleId: K;
  crumb: string;
  initial: (params: TParams) => TValue;
  target: (params: TParams) => TValue;
  createVoice: (ctx: AudioContext, loop: AudioBuffer, value: TValue, params: TParams) => V;
  untouched: (value: TValue) => boolean;
  describe: (value: TValue) => string;
  toAnswer: (value: TValue, params: TParams) => Answers[K];
  fromAnswer: (answer: Answers[K]) => TValue;
}

type Change<TValue, V> = (next: TValue, apply: (voice: V) => void) => void;

interface MatchProps<K extends MatchModule, TParams extends { bpm: number }, TValue, V extends Voice> {
  config: MatchConfig<K, TParams, TValue, V>;
  children: (value: TValue, params: TParams, change: Change<TValue, V>) => ReactNode;
}

function MatchRound<K extends MatchModule, TParams extends { bpm: number }, TValue, V extends Voice>({
  config,
  children,
  engine,
  onNext,
}: MatchProps<K, TParams, TValue, V> & { engine: AudioEngine; onNext: () => void }) {
  const { exercise, result, submit } = useExercise<K, TParams>(config.moduleId);
  const params = exercise.params!;
  const [value, setValue] = useState(() => config.initial(params));
  const player = useVoicePlayer<Side, V>();
  const loop = useRef<AudioBuffer | null>(null);
  const untouched = config.untouched(value);

  async function play(side: Side) {
    await engine.ensureContext();
    loop.current ??= await renderDrumLoopBuffer(params.bpm);
    player.play(side, config.createVoice(engine.context, loop.current, side === "yours" ? value : config.target(params), params));
  }

  const change: Change<TValue, V> = (next, apply) => {
    setValue(next);
    player.withVoice("yours", apply);
  };

  function validate() {
    player.stop();
    submit(config.toAnswer(value, params));
  }

  return (
    <ExercisePage moduleId={config.moduleId} crumb={config.crumb} title={exercise.prompt}>
      <div className="game-panel">
        <div className="panel-row">
          <PanelButton active={player.mode === "reference"} icon={Play} label="Référence (cible)" onClick={() => void play("reference")} />
          <PanelButton active={player.mode === "yours"} icon={Play} label="Ton réglage" onClick={() => void play("yours")} />
        </div>
        {children(value, params, change)}
      </div>

      {!result && (
        <button type="button" className="submit" disabled={untouched} onClick={validate}>
          {untouched ? "Fais un réglage pour valider" : "Valider"}
        </button>
      )}

      {result && (
        <Feedback
          correct={result.correct}
          score={result.score}
          explanation={`${result.explanation} Cible : ${config.describe(config.fromAnswer(result.answer))}. Toi : ${config.describe(value)}.`}
          onNext={onNext}
        />
      )}
    </ExercisePage>
  );
}

export function MatchExercise<K extends MatchModule, TParams extends { bpm: number }, TValue, V extends Voice>(props: MatchProps<K, TParams, TValue, V>) {
  const engine = useAudioEngine();
  return <Rounds>{(next) => <MatchRound {...props} engine={engine} onNext={next} />}</Rounds>;
}
