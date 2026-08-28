import { useEffect, useState } from "react";
import { randomExercise, submitAnswer } from "../api/client";
import type { AnswerResult, ModuleId, PublicExercise } from "../api/types";
import { QCM } from "../components/QCM";
import { Feedback } from "../components/Feedback";
import { ScoreBadge } from "../components/ScoreBadge";
import { SamplePlayer } from "../components/SamplePlayer";
import { recordAttempt } from "../state/sessionScore";

interface SampleBasedModuleProps {
  moduleId: ModuleId;
  title: string;
  /** Multi-select (module 2) vs single-select (modules 1, 3, 4). */
  multiple: boolean;
  /** Maps the raw QCM selection into the JSON shape the API expects for
   * this module's answer (e.g. {optionId} vs {optionIds} vs {present}). */
  buildAnswer: (selectedIds: string[]) => unknown;
}

/** Shared runner for the four sample-based recognition modules (1-4): they
 * all share the same shape — play a static audio extract, answer a QCM,
 * get graded server-side. Only the answer JSON shape and single/multi
 * selection differ, which the caller supplies. */
export function SampleBasedModule({ moduleId, title, multiple, buildAnswer }: SampleBasedModuleProps) {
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

  if (loading) return <p>Chargement de l'exercice…</p>;
  if (error) return <p className="error">Erreur : {error}</p>;
  if (!exercise) return null;

  return (
    <section className="exercise">
      <header className="exercise-header">
        <h2>{title}</h2>
        <ScoreBadge moduleId={moduleId} />
      </header>

      <p className="exercise-prompt">{exercise.prompt}</p>

      {exercise.audioUrl && <SamplePlayer url={exercise.audioUrl} />}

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
    </section>
  );
}
