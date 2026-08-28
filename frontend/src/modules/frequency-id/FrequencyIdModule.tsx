import { useEffect, useRef, useState } from "react";
import { randomExercise, submitAnswer } from "../../api/client";
import type { AnswerResult, FrequencyIdAnswer, FrequencyIdParams, PublicExercise } from "../../api/types";
import { useAudioEngine } from "../../audio/useAudioEngine";
import { FilteredVoice } from "../../audio/AudioEngine";
import { QCM } from "../../components/QCM";
import { Feedback } from "../../components/Feedback";
import { ScoreBadge } from "../../components/ScoreBadge";
import { recordAttempt } from "../../state/sessionScore";
import { FrequencySlider } from "./FrequencySlider";

type Listen = "reference" | "probe";

export function FrequencyIdModule() {
  const engine = useAudioEngine();
  const [exercise, setExercise] = useState<PublicExercise<FrequencyIdParams> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnswerResult<FrequencyIdAnswer> | null>(null);
  const [listening, setListening] = useState<Listen | null>(null);
  const [probeFreq, setProbeFreq] = useState(1000);

  const referenceVoice = useRef<FilteredVoice | null>(null);
  const probeVoice = useRef<FilteredVoice | null>(null);

  async function loadExercise() {
    setLoading(true);
    setError(null);
    setResult(null);
    setListening(null);
    stopVoices();
    try {
      const ex = await randomExercise<FrequencyIdParams>("frequency-id");
      setExercise(ex);
      if (ex.params?.sliderRangeHz) {
        // start the probe roughly in the middle of the range, on a log scale
        const [min, max] = ex.params.sliderRangeHz;
        setProbeFreq(Math.sqrt(min * max));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur inconnue");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadExercise();
    return () => stopVoices();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function stopVoices() {
    referenceVoice.current?.stop();
    referenceVoice.current = null;
    probeVoice.current?.stop();
    probeVoice.current = null;
  }

  async function ensureVoices(params: FrequencyIdParams) {
    await engine.ensureContext();
    if (!referenceVoice.current) {
      const buffer =
        params.noiseType === "music" && params.sourceUrl
          ? await engine.loadMusicBuffer(params.sourceUrl)
          : engine.getPinkNoiseBuffer();

      referenceVoice.current = new FilteredVoice(engine.context, buffer, {
        type: params.filterType,
        frequencyHz: params.centerFreqHz,
        gainDb: params.gainDb,
        q: params.qFactor,
      });
      referenceVoice.current.start();
      referenceVoice.current.setMuted(true);

      probeVoice.current = new FilteredVoice(engine.context, buffer, {
        type: params.filterType,
        frequencyHz: probeFreq,
        gainDb: params.gainDb,
        q: params.qFactor,
      });
      probeVoice.current.start();
      probeVoice.current.setMuted(true);
    }
  }

  async function listenTo(which: Listen) {
    if (!exercise?.params) return;
    await ensureVoices(exercise.params);
    referenceVoice.current?.setMuted(which !== "reference");
    probeVoice.current?.setMuted(which !== "probe");
    setListening(which);
  }

  function onProbeChange(freq: number) {
    setProbeFreq(freq);
    probeVoice.current?.setFilter({ frequencyHz: freq });
  }

  async function onSubmit(answer: FrequencyIdAnswer) {
    if (!exercise) return;
    stopVoices();
    setListening(null);
    const res = await submitAnswer<FrequencyIdAnswer>("frequency-id", exercise.id, answer);
    setResult(res);
    recordAttempt("frequency-id", res.correct, res.score);
  }

  if (loading) return <p>Chargement de l'exercice…</p>;
  if (error) return <p className="error">Erreur : {error}</p>;
  if (!exercise?.params) return null;

  const params = exercise.params;

  return (
    <section className="exercise">
      <header className="exercise-header">
        <h2>Identification de fréquences</h2>
        <ScoreBadge moduleId="frequency-id" />
      </header>

      <p className="exercise-prompt">{exercise.prompt}</p>

      <div className="listen-controls">
        <button
          type="button"
          className={`btn${listening === "reference" ? " btn--active" : ""}`}
          onClick={() => void listenTo("reference")}
        >
          ▶ Écouter la référence
        </button>
        {params.answerMode === "slider" && (
          <button
            type="button"
            className={`btn${listening === "probe" ? " btn--active" : ""}`}
            onClick={() => void listenTo("probe")}
          >
            ▶ Écouter ta zone (déplace le curseur pour comparer)
          </button>
        )}
        {listening && (
          <button type="button" className="btn" onClick={() => void listenTo(listening)}>
            ⏸ (relire)
          </button>
        )}
      </div>

      {!result && params.answerMode === "qcm" && exercise.options && (
        <QCM options={exercise.options} onSubmit={([optionId]) => void onSubmit({ optionId })} />
      )}

      {!result && params.answerMode === "slider" && (
        <div className="slider-answer">
          <FrequencySlider valueHz={probeFreq} onChange={onProbeChange} />
          <button type="button" className="btn btn--primary" onClick={() => void onSubmit({ frequencyHz: probeFreq })}>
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
