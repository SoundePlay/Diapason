import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Play } from "lucide-react";
import { randomExercise, submitAnswer } from "../../api/client";
import type { AnswerResult, DrumEqMatchParams, EqMatchAnswer, PublicExercise } from "../../api/types";
import { useAudioEngine } from "../../audio/useAudioEngine";
import { MultiBandVoice, renderDrumLoopBuffer } from "../../audio/AudioEngine";
import { Feedback } from "../../components/Feedback";
import { ScoreBadge } from "../../components/ScoreBadge";
import { recordAttempt } from "../../state/sessionScore";
import { formatFreq } from "../../audio/AudioEngine";

const describe = (gainsDb: number[]) => gainsDb.map((g) => `${g > 0 ? "+" : ""}${g}`).join(" / ") + " dB";
/** Headroom for big EQ boosts: at 0.8 the boosted loop clipped. */
const OUTPUT_GAIN = 0.45;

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
      yourVoice.current = new MultiBandVoice(engine.context, loopBuffer.current, freqs, gains, OUTPUT_GAIN);
      yourVoice.current.start();
    } else {
      const targetGains = exercise.params.targetCurve.map((b) => b.gainDb);
      refVoice.current = new MultiBandVoice(engine.context, loopBuffer.current, freqs, targetGains, OUTPUT_GAIN);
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

  if (loading) return <p className="exercise-page">Chargement de l'exercice…</p>;
  if (error) return <p className="exercise-page error">Erreur : {error}</p>;
  if (!exercise?.params) return null;

  return (
    <div className="exercise-page">
      <Link to="/" className="exercise-back">
        <ArrowLeft className="icon" size={15} />
        Retour aux modules
      </Link>

      <div className="exercise-header">
        <p className="exercise-crumb">Module 6 · Égalisation d'une batterie</p>
        <ScoreBadge moduleId="drum-eq-match" />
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

        <div className="eq-bands" style={{ marginTop: 22 }}>
          {exercise.params.userBands.map((freq, i) => (
            <div key={freq} className="eq-band">
              <label>{formatFreq(freq)}</label>
              <input
                type="range"
                className="bare"
                min={exercise.params!.gainRangeDbMin}
                max={exercise.params!.gainRangeDbMax}
                step={0.5}
                value={gains[i] ?? 0}
                onChange={(e) => onGainChange(i, Number(e.target.value))}
              />
              <span>{(gains[i] ?? 0).toFixed(1)} dB</span>
            </div>
          ))}
        </div>
      </div>

      {!result && (
        <button type="button" className="submit" disabled={gains.every((g) => g === 0)} onClick={() => void onSubmit()}>
          {gains.every((g) => g === 0) ? "Fais un réglage pour valider" : "Valider"}
        </button>
      )}

      {result && (
        <Feedback
          correct={result.correct}
          score={result.score}
          explanation={`${result.explanation} Cible : ${describe(result.answer.bands.map((b) => b.gainDb))}. Toi : ${describe(gains)}.`}
          onNext={() => void loadExercise()}
        />
      )}
    </div>
  );
}
