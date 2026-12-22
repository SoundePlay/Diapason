import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Play } from "lucide-react";
import { randomExercise, submitAnswer } from "../../api/client";
import type { AnswerResult, CompressionMatchParams, CompressorAnswer, PublicExercise } from "../../api/types";
import { useAudioEngine } from "../../audio/useAudioEngine";
import { CompressedVoice, renderDrumLoopBuffer } from "../../audio/AudioEngine";
import { Feedback } from "../../components/Feedback";
import { ScoreBadge } from "../../components/ScoreBadge";
import { recordAttempt } from "../../state/sessionScore";
import { COMPRESSION_START } from "../../api/startSettings";

const describe = (c: CompressorAnswer) =>
  `seuil ${c.thresholdDb} dB, ratio ${c.ratio}:1, attaque ${Math.round(c.attackSec * 1000)} ms, release ${Math.round(c.releaseSec * 1000)} ms`;

export function CompressionMatchModule() {
  const engine = useAudioEngine();
  const [exercise, setExercise] = useState<PublicExercise<CompressionMatchParams> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnswerResult<CompressorAnswer> | null>(null);
  const [params, setParams] = useState<CompressorAnswer>(COMPRESSION_START);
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
      setParams(COMPRESSION_START);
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

  if (loading) return <p className="exercise-page">Chargement de l'exercice…</p>;
  if (error) return <p className="exercise-page error">Erreur : {error}</p>;
  if (!exercise?.params) return null;
  const p = exercise.params;

  return (
    <div className="exercise-page">
      <Link to="/" className="exercise-back">
        <ArrowLeft className="icon" size={15} />
        Retour aux modules
      </Link>

      <div className="exercise-header">
        <p className="exercise-crumb">Module 7 · Pratique de la compression</p>
        <ScoreBadge moduleId="compression-match" />
      </div>
      <h1 className="exercise-title">{exercise.prompt}</h1>

      <div className="game-panel">
        <div className="panel-row">
          <button type="button" className={`panel-btn${mode === "reference" ? " active" : ""}`} onClick={() => void play("reference")}>
            <Play className="icon" size={16} />
            Référence (cible)
          </button>
          <button type="button" className={`panel-btn${mode === "yours" ? " active" : ""}`} onClick={() => void play("yours")}>
            <Play className="icon" size={16} />
            Ton réglage
          </button>
        </div>

        <div className="compressor-controls" style={{ marginTop: 22 }}>
          <label>
            Threshold: {params.thresholdDb.toFixed(1)} dB
            <input type="range" className="bare" min={p.thresholdDbMin} max={p.thresholdDbMax} step={0.5}
              value={params.thresholdDb} onChange={(e) => updateParam("thresholdDb", Number(e.target.value))} />
          </label>
          <label>
            Ratio: {params.ratio.toFixed(1)}:1
            <input type="range" className="bare" min={p.ratioMin} max={p.ratioMax} step={0.5}
              value={params.ratio} onChange={(e) => updateParam("ratio", Number(e.target.value))} />
          </label>
          <label>
            Attack: {Math.round(params.attackSec * 1000)} ms
            <input type="range" className="bare" min={p.attackSecMin} max={p.attackSecMax} step={0.001}
              value={params.attackSec} onChange={(e) => updateParam("attackSec", Number(e.target.value))} />
          </label>
          <label>
            Release: {Math.round(params.releaseSec * 1000)} ms
            <input type="range" className="bare" min={p.releaseSecMin} max={p.releaseSecMax} step={0.01}
              value={params.releaseSec} onChange={(e) => updateParam("releaseSec", Number(e.target.value))} />
          </label>
        </div>
      </div>

      {!result && (
        <button type="button" className="submit" disabled={params === COMPRESSION_START} onClick={() => void onSubmit()}>
          {params === COMPRESSION_START ? "Fais un réglage pour valider" : "Valider"}
        </button>
      )}

      {result && (
        <Feedback
          correct={result.correct}
          score={result.score}
          explanation={`${result.explanation} Cible : ${describe(result.answer)}. Toi : ${describe(params)}.`}
          onNext={() => void loadExercise()}
        />
      )}
    </div>
  );
}
