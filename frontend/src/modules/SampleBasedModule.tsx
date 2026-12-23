import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { randomExercise, submitAnswer } from "../api/client";
import type { AnswerResult, ModuleId, PublicExercise } from "../api/types";
import { QCM } from "../components/QCM";
import { Feedback } from "../components/Feedback";
import { ScoreBadge } from "../components/ScoreBadge";
import { SamplePlayer } from "../components/SamplePlayer";
import { recordAttempt } from "../state/sessionScore";
import type { ExtractParams } from "../audio/extracts";

interface SampleBasedModuleProps {
  moduleId: ModuleId;
  crumb: string;
  multiple: boolean;
  buildAnswer: (selectedIds: string[]) => unknown;
}

const WAVE_HEIGHTS = [40, 65, 30, 72, 50, 85, 45, 60, 35, 78, 55, 42, 68, 32, 58, 48];

export function SampleBasedModule({ moduleId, crumb, multiple, buildAnswer }: SampleBasedModuleProps) {
  const [exercise, setExercise] = useState<PublicExercise | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnswerResult | null>(null);

  async function loadExercise() {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      setExercise(await randomExercise(moduleId));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur inconnue");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadExercise();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moduleId]);

  async function onSubmit(selectedIds: string[]) {
    if (!exercise) return;
    const res = await submitAnswer(moduleId, exercise.id, buildAnswer(selectedIds));
    setResult(res);
    recordAttempt(moduleId, res.correct, res.score);
  }

  if (loading) return <p className="exercise-page">Chargement de l'exercice…</p>;
  if (error) return <p className="exercise-page error">Erreur : {error}</p>;
  if (!exercise) return null;

  return (
    <div className="exercise-page">
      <Link to="/" className="exercise-back">
        <ArrowLeft className="icon" size={15} />
        Retour aux modules
      </Link>

      <div className="exercise-header">
        <p className="exercise-crumb">{crumb}</p>
        <ScoreBadge moduleId={moduleId} />
      </div>
      <h1 className="exercise-title">{exercise.prompt}</h1>

      {(exercise.audioUrl || exercise.params != null) && (
        <div className="game-panel">
          <div className="wave">
            {WAVE_HEIGHTS.map((h, i) => (
              <div key={i} className="bar" style={{ height: `${h}%` }} />
            ))}
          </div>
          <SamplePlayer key={exercise.id} url={exercise.audioUrl} params={exercise.params as ExtractParams | undefined} />
        </div>
      )}

      {!result && exercise.options && (
        <QCM options={exercise.options} multiple={multiple} onSubmit={onSubmit} />
      )}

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
