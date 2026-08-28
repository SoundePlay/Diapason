import { useEffect, useRef, useState } from "react";
import { randomExercise, submitAnswer } from "../../api/client";
import type { AnswerResult, CompressionMatchParams, CompressorAnswer, PublicExercise } from "../../api/types";
import { useAudioEngine } from "../../audio/useAudioEngine";
import { CompressedVoice, renderDrumLoopBuffer } from "../../audio/AudioEngine";
import { Feedback } from "../../components/Feedback";
import { ScoreBadge } from "../../components/ScoreBadge";
import { recordAttempt } from "../../state/sessionScore";

const DEFAULT_PARAMS: CompressorAnswer = { thresholdDb: -12, ratio: 2, attackSec: 0.02, releaseSec: 0.2 };

export function CompressionMatchModule() {
  const engine = useAudioEngine();
  const [exercise, setExercise] = useState<PublicExercise<CompressionMatchParams> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnswerResult<CompressorAnswer> | null>(null);
  const [params, setParams] = useState<CompressorAnswer>(DEFAULT_PARAMS);
  const [mode, setMode] = useState<"stopped" | "yours" | "reference">("stopped");

  const yourVoice = useRef<CompressedVoice | null>(null);
  const refVoice = useRef<CompressedVoice | null>(null);
  const loopBuffer = useRef<AudioBuffer | null>(null);

  async function loadExercise() {
    setLoading(true);
    setError(null);
    setResult(null);
    stopAll();
    try {
      const ex = await randomExercise<CompressionMatchParams>("compression-match");
      setExercise(ex);
      setParams(DEFAULT_PARAMS);
      loopBuffer.current = null;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur inconnue");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadExercise();
    return () => stopAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function stopAll() {
    yourVoice.current?.stop();
    yourVoice.current = null;
    refVoice.current?.stop();
    refVoice.current = null;
    setMode("stopped");
  }

  async function play(which: "yours" | "reference") {
    if (!exercise?.params) return;
    await engine.ensureContext();
    if (!loopBuffer.current) {
      loopBuffer.current = await renderDrumLoopBuffer(exercise.params.bpm);
    }
    stopAll();
    if (which === "yours") {
      yourVoice.current = new CompressedVoice(engine.context, loopBuffer.current, params);
      yourVoice.current.start();
    } else {
      refVoice.current = new CompressedVoice(engine.context, loopBuffer.current, exercise.params.targetParams);
      refVoice.current.start();
    }
    setMode(which);
  }

  function updateParam<K extends keyof CompressorAnswer>(key: K, value: number) {
    setParams((prev) => {
      const next = { ...prev, [key]: value };
      yourVoice.current?.setParams({ [key]: value });
      return next;
    });
  }

  async function onSubmit() {
    if (!exercise) return;
    stopAll();
    const res = await submitAnswer<CompressorAnswer>("compression-match", exercise.id, params);
    setResult(res);
    recordAttempt("compression-match", res.correct, res.score);
  }

  if (loading) return <p>Chargement de l'exercice…</p>;
  if (error) return <p className="error">Erreur : {error}</p>;
  if (!exercise?.params) return null;
  const p = exercise.params;

  return (
    <section className="exercise">
      <header className="exercise-header">
        <h2>Pratique de la compression</h2>
        <ScoreBadge moduleId="compression-match" />
      </header>

      <p className="exercise-prompt">{exercise.prompt}</p>

      <div className="listen-controls">
        <button type="button" className={`btn${mode === "reference" ? " btn--active" : ""}`} onClick={() => void play("reference")}>
          ▶ Référence (cible)
        </button>
        <button type="button" className={`btn${mode === "yours" ? " btn--active" : ""}`} onClick={() => void play("yours")}>
          ▶ Ton réglage
        </button>
      </div>

      {!result && (
        <div className="compressor-controls">
          <label>
            Threshold: {params.thresholdDb.toFixed(1)} dB
            <input type="range" min={p.thresholdDbMin} max={p.thresholdDbMax} step={0.5}
              value={params.thresholdDb} onChange={(e) => updateParam("thresholdDb", Number(e.target.value))} />
          </label>
          <label>
            Ratio: {params.ratio.toFixed(1)}:1
            <input type="range" min={p.ratioMin} max={p.ratioMax} step={0.5}
              value={params.ratio} onChange={(e) => updateParam("ratio", Number(e.target.value))} />
          </label>
          <label>
            Attack: {Math.round(params.attackSec * 1000)} ms
            <input type="range" min={p.attackSecMin} max={p.attackSecMax} step={0.001}
              value={params.attackSec} onChange={(e) => updateParam("attackSec", Number(e.target.value))} />
          </label>
          <label>
            Release: {Math.round(params.releaseSec * 1000)} ms
            <input type="range" min={p.releaseSecMin} max={p.releaseSecMax} step={0.01}
              value={params.releaseSec} onChange={(e) => updateParam("releaseSec", Number(e.target.value))} />
          </label>
          <button type="button" className="btn btn--primary" onClick={() => void onSubmit()}>
            Valider
          </button>
        </div>
      )}

      {result && (
        <Feedback
          correct={result.correct}
          score={result.score}
          explanation={result.explanation}
          onNext={() => void loadExercise()}
        />
      )}
    </section>
  );
}
