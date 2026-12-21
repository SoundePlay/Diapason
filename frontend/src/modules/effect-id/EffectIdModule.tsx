import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Play, Square } from "lucide-react";
import { randomExercise, submitAnswer } from "../../api/client";
import type { AnswerResult, EffectIdParams, EffectSpec, PublicExercise } from "../../api/types";
import { useAudioEngine } from "../../audio/useAudioEngine";
import {
  CompressedVoice,
  FilteredVoice,
  GatedVoice,
  InsertVoice,
  createDistortion,
  createReverb,
  renderDrumLoopBuffer,
} from "../../audio/AudioEngine";
import { QCM } from "../../components/QCM";
import { Feedback } from "../../components/Feedback";
import { ScoreBadge } from "../../components/ScoreBadge";
import { recordAttempt } from "../../state/sessionScore";

type Voice = { start(): void; stop(): void };

function afterVoice(ctx: AudioContext, buffer: AudioBuffer, fx: EffectSpec): Voice {
  switch (fx.kind) {
    case "none":
      return new InsertVoice(ctx, buffer, ctx.createGain());
    case "eq":
      return new FilteredVoice(ctx, buffer, fx);
    case "compression":
      return new CompressedVoice(ctx, buffer, fx);
    case "gate":
      return new GatedVoice(ctx, buffer, fx);
    case "distortion":
      return new InsertVoice(ctx, buffer, createDistortion(ctx, fx.amount));
    case "reverb":
      return new InsertVoice(ctx, buffer, createReverb(ctx, fx.decaySec, fx.wet));
  }
}

export function EffectIdModule() {
  const engine = useAudioEngine();
  const [exercise, setExercise] = useState<PublicExercise<EffectIdParams> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnswerResult | null>(null);
  const [mode, setMode] = useState<"stopped" | "before" | "after">("stopped");

  const voice = useRef<Voice | null>(null);
  const sourceBuffer = useRef<AudioBuffer | null>(null);

  async function loadExercise() {
    setLoading(true);
    setError(null);
    setResult(null);
    stop();
    try {
      setExercise(await randomExercise<EffectIdParams>("effect-id"));
      sourceBuffer.current = null;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur inconnue");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadExercise();
    return () => stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function stop() {
    voice.current?.stop();
    voice.current = null;
    setMode("stopped");
  }

  async function play(which: "before" | "after") {
    if (!exercise?.params) return;
    if (mode === which) return stop();
    const p = exercise.params;
    const ctx = await engine.ensureContext();
    if (!sourceBuffer.current) {
      sourceBuffer.current =
        p.sourceType === "pink-noise" ? engine.getPinkNoiseBuffer() : await renderDrumLoopBuffer(p.bpm ?? 100);
    }
    stop();
    voice.current =
      which === "before"
        ? new InsertVoice(ctx, sourceBuffer.current, ctx.createGain())
        : afterVoice(ctx, sourceBuffer.current, p.effect);
    voice.current.start();
    setMode(which);
  }

  async function onSubmit([optionId]: string[]) {
    if (!exercise) return;
    stop();
    const res = await submitAnswer("effect-id", exercise.id, { optionId });
    setResult(res);
    recordAttempt("effect-id", res.correct, res.score);
  }

  if (loading) return <p className="exercise-page">Chargement de l'exercice…</p>;
  if (error) return <p className="exercise-page error">Erreur : {error}</p>;
  if (!exercise) return null;

  const Icon = (which: "before" | "after") => (mode === which ? Square : Play);
  const BeforeIcon = Icon("before");
  const AfterIcon = Icon("after");

  return (
    <div className="exercise-page">
      <Link to="/" className="exercise-back">
        <ArrowLeft className="icon" size={15} />
        Retour aux modules
      </Link>

      <div className="exercise-header">
        <p className="exercise-crumb">Module 9 · Reconnaissance de traitement</p>
        <ScoreBadge moduleId="effect-id" />
      </div>
      <h1 className="exercise-title">{exercise.prompt}</h1>

      <div className="game-panel">
        <div className="panel-row">
          <button type="button" className={`panel-btn${mode === "before" ? " active" : ""}`} onClick={() => void play("before")}>
            <BeforeIcon className="icon" size={16} />
            Avant (sec)
          </button>
          <button type="button" className={`panel-btn${mode === "after" ? " active" : ""}`} onClick={() => void play("after")}>
            <AfterIcon className="icon" size={16} />
            Après (traité)
          </button>
        </div>
      </div>

      {!result && exercise.options && <QCM options={exercise.options} onSubmit={(ids) => void onSubmit(ids)} />}

      {result && (
        <Feedback
          correct={result.correct}
          score={result.score}
          explanation={result.explanation}
          onNext={() => void loadExercise()}
        />
      )}
    </div>
  );
}
