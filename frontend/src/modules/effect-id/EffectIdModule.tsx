import { useRef } from "react";
import { Play, Square } from "lucide-react";
import type { EffectIdParams } from "../../api/types";
import { renderDrumLoopBuffer } from "../../audio/drums";
import type { AudioEngine } from "../../audio/AudioEngine";
import { useAudioEngine } from "../../audio/useAudioEngine";
import { ExercisePage } from "../../components/ExercisePage";
import { Feedback } from "../../components/Feedback";
import { PanelButton } from "../../components/PanelButton";
import { QCM } from "../../components/QCM";
import { Rounds } from "../shared/Rounds";
import { useExercise } from "../shared/useExercise";
import { useVoicePlayer } from "../shared/useVoicePlayer";
import { dryVoice, processedVoice } from "./effectVoices";

type Side = "before" | "after";

function EffectRound({ engine, onNext }: { engine: AudioEngine; onNext: () => void }) {
  const { exercise, result, submit } = useExercise<"effect-id", EffectIdParams>("effect-id");
  const params = exercise.params!;
  const player = useVoicePlayer<Side>();
  const sourceBuffer = useRef<AudioBuffer | null>(null);

  async function loadSource() {
    sourceBuffer.current ??= params.sourceType === "pink-noise" ? engine.getPinkNoiseBuffer() : await renderDrumLoopBuffer(params.bpm ?? 100);
    return sourceBuffer.current;
  }

  async function play(side: Side) {
    if (player.mode === side) return player.stop();
    const ctx = await engine.ensureContext();
    const buffer = await loadSource();
    player.play(side, side === "before" ? dryVoice(ctx, buffer) : processedVoice(ctx, buffer, params.effect));
  }

  function answer([optionId]: string[]) {
    player.stop();
    submit({ optionId });
  }

  const button = (side: Side, label: string) => (
    <PanelButton active={player.mode === side} icon={player.mode === side ? Square : Play} label={label} onClick={() => void play(side)} />
  );

  return (
    <ExercisePage moduleId="effect-id" crumb="Module 9 · Reconnaissance de traitement" title={exercise.prompt}>
      <div className="game-panel">
        <div className="panel-row">
          {button("before", "Avant (sec)")}
          {button("after", "Après (traité)")}
        </div>
      </div>

      {!result && exercise.options && <QCM options={exercise.options} onSubmit={answer} />}

      {result && <Feedback correct={result.correct} score={result.score} explanation={result.explanation} onNext={onNext} />}
    </ExercisePage>
  );
}

export function EffectIdModule() {
  const engine = useAudioEngine();
  return <Rounds>{(next) => <EffectRound engine={engine} onNext={next} />}</Rounds>;
}
