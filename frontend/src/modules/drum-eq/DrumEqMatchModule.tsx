import { useEffect, useRef, useState } from "react";
import { randomExercise, submitAnswer } from "../../api/client";
import type { AnswerResult, DrumEqMatchParams, EqMatchAnswer, PublicExercise } from "../../api/types";
import { useAudioEngine } from "../../audio/useAudioEngine";
import { MultiBandVoice, renderDrumLoopBuffer } from "../../audio/AudioEngine";
import { Feedback } from "../../components/Feedback";
import { ScoreBadge } from "../../components/ScoreBadge";
import { recordAttempt } from "../../state/sessionScore";
import { formatFreq } from "../../audio/AudioEngine";

export function DrumEqMatchModule() {
  const engine = useAudioEngine();
  const [exercise, setExercise] = useState<PublicExercise<DrumEqMatchParams> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnswerResult<EqMatchAnswer> | null>(null);
  const [gains, setGains] = useState<number[]>([]);
  const [mode, setMode] = useState<"stopped" | "yours" | "reference">("stopped");

  const yourVoice = useRef<MultiBandVoice | null>(null);
  const refVoice = useRef<MultiBandVoice | null>(null);
  const loopBuffer = useRef<AudioBuffer | null>(null);

  async function loadExercise() {
    setLoading(true);
    setError(null);
    setResult(null);
    stopAll();
    try {
      const ex = await randomExercise<DrumEqMatchParams>("drum-eq-match");
      setExercise(ex);
      setGains(new Array(ex.params?.userBands.length ?? 0).fill(0));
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
    const freqs = exercise.params.userBands;
    if (which === "yours") {
      yourVoice.current = new MultiBandVoice(engine.context, loopBuffer.current, freqs, gains);
      yourVoice.current.start();
    } else {
      const targetGains = exercise.params.targetCurve.map((b) => b.gainDb);
      refVoice.current = new MultiBandVoice(engine.context, loopBuffer.current, freqs, targetGains);
      refVoice.current.start();
    }
    setMode(which);
  }

  function onGainChange(index: number, gainDb: number) {
    setGains((prev) => {
      const next = [...prev];
      next[index] = gainDb;
      return next;
    });
    yourVoice.current?.setBandGain(index, gainDb);
  }

  async function onSubmit() {
    if (!exercise?.params) return;
    stopAll();
    const answer: EqMatchAnswer = {
      bands: exercise.params.userBands.map((freq, i) => ({ freq, gainDb: gains[i] })),
    };
    const res = await submitAnswer<EqMatchAnswer>("drum-eq-match", exercise.id, answer);
    setResult(res);
    recordAttempt("drum-eq-match", res.correct, res.score);
  }

  if (loading) return <p>Chargement de l'exercice…</p>;
  if (error) return <p className="error">Erreur : {error}</p>;
  if (!exercise?.params) return null;

  return (
    <section className="exercise">
      <header className="exercise-header">
        <h2>Égalisation d'une batterie</h2>
        <ScoreBadge moduleId="drum-eq-match" />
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
        <div className="eq-bands">
          {exercise.params.userBands.map((freq, i) => (
            <div key={freq} className="eq-band">
              <label>{formatFreq(freq)}</label>
              <input
                type="range"
                min={exercise.params!.gainRangeDbMin}
                max={exercise.params!.gainRangeDbMax}
                step={0.5}
                value={gains[i] ?? 0}
                onChange={(e) => onGainChange(i, Number(e.target.value))}
              />
              <span>{(gains[i] ?? 0).toFixed(1)} dB</span>
            </div>
          ))}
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
