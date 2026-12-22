import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Play } from "lucide-react";
import { randomExercise, submitAnswer } from "../../api/client";
import type { AnswerResult, GateAnswer, GateMatchParams, PublicExercise } from "../../api/types";
import { useAudioEngine } from "../../audio/useAudioEngine";
import { GatedVoice, renderDrumLoopBuffer } from "../../audio/AudioEngine";
import { Feedback } from "../../components/Feedback";
import { ScoreBadge } from "../../components/ScoreBadge";
import { recordAttempt } from "../../state/sessionScore";
import { GATE_START } from "../../api/startSettings";

const describe = (g: GateAnswer) =>
  `seuil ${g.thresholdDb} dB, attaque ${Math.round(g.attackSec * 1000)} ms, hold ${Math.round(g.holdSec * 1000)} ms, release ${Math.round(g.releaseSec * 1000)} ms`;

export function GateMatchModule() {
  const engine = useAudioEngine();
  const [exercise, setExercise] = useState<PublicExercise<GateMatchParams> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnswerResult<GateAnswer> | null>(null);
  const [params, setParams] = useState<GateAnswer>(GATE_START);
  const [mode, setMode] = useState<"stopped" | "yours" | "reference">("stopped");

  const yourVoice = useRef<GatedVoice | null>(null);
  const refVoice = useRef<GatedVoice | null>(null);
  const loopBuffer = useRef<AudioBuffer | null>(null);

  async function loadExercise() {
    setLoading(true);
    setError(null);
    setResult(null);
    stopAll();
    try {
      const ex = await randomExercise<GateMatchParams>("gate-match");
      setExercise(ex);
      setParams(GATE_START);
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
      yourVoice.current = new GatedVoice(engine.context, loopBuffer.current, params);
      yourVoice.current.start();
    } else {
      refVoice.current = new GatedVoice(engine.context, loopBuffer.current, exercise.params.targetParams);
      refVoice.current.start();
    }
    setMode(which);
  }

  function updateParam<K extends keyof GateAnswer>(key: K, value: number) {
    setParams((prev) => {
      const next = { ...prev, [key]: value };
      yourVoice.current?.setParams({ [key]: value });
      return next;
    });
  }

  async function onSubmit() {
    if (!exercise) return;
    stopAll();
    const res = await submitAnswer<GateAnswer>("gate-match", exercise.id, params);
    setResult(res);
    recordAttempt("gate-match", res.correct, res.score);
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
        <p className="exercise-crumb">Module 8 · Pratique du gate</p>
        <ScoreBadge moduleId="gate-match" />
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
            Attack: {Math.round(params.attackSec * 1000)} ms
            <input type="range" className="bare" min={p.attackSecMin} max={p.attackSecMax} step={0.001}
              value={params.attackSec} onChange={(e) => updateParam("attackSec", Number(e.target.value))} />
          </label>
          <label>
            Hold: {Math.round(params.holdSec * 1000)} ms
            <input type="range" className="bare" min={p.holdSecMin} max={p.holdSecMax} step={0.01}
              value={params.holdSec} onChange={(e) => updateParam("holdSec", Number(e.target.value))} />
          </label>
          <label>
            Release: {Math.round(params.releaseSec * 1000)} ms
            <input type="range" className="bare" min={p.releaseSecMin} max={p.releaseSecMax} step={0.01}
              value={params.releaseSec} onChange={(e) => updateParam("releaseSec", Number(e.target.value))} />
          </label>
        </div>
      </div>

      {!result && (
        <button type="button" className="submit" disabled={params === GATE_START} onClick={() => void onSubmit()}>
          {params === GATE_START ? "Fais un réglage pour valider" : "Valider"}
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
