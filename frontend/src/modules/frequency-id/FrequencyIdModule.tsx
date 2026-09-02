import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Headphones, Volume2 } from "lucide-react";
import { assetUrl, randomExercise, submitAnswer } from "../../api/client";
import type { AnswerResult, FrequencyIdAnswer, FrequencyIdParams, PublicExercise } from "../../api/types";
import { useAudioEngine } from "../../audio/useAudioEngine";
import { FilteredVoice } from "../../audio/AudioEngine";
import { QCM } from "../../components/QCM";
import { Feedback } from "../../components/Feedback";
import { ScoreBadge } from "../../components/ScoreBadge";
import { recordAttempt } from "../../state/sessionScore";
import { FrequencySlider } from "./FrequencySlider";

type Listen = "reference" | "probe";

const WAVE_HEIGHTS = [28, 52, 38, 68, 82, 58, 92, 72, 48, 62, 34, 78, 88, 52, 42, 68, 58, 32, 48, 72, 82, 38, 28, 52];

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
          ? await engine.loadMusicBuffer(assetUrl(params.sourceUrl))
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

  if (loading) return <p className="exercise-page">Chargement de l'exercice…</p>;
  if (error)
    return (
      <p className="exercise-page error">Erreur : {error}</p>
    );
  if (!exercise?.params) return null;

  const params = exercise.params;

  return (
    <div className="exercise-page">
      <Link to="/" className="exercise-back">
        <ArrowLeft className="icon" size={15} />
        Retour aux modules
      </Link>

      <div className="exercise-header">
        <p className="exercise-crumb">Module 5 · Ear training EQ</p>
        <ScoreBadge moduleId="frequency-id" />
      </div>
      <h1 className="exercise-title">{exercise.prompt}</h1>
      <p className="exercise-sub">
        Écoute la référence, puis balaye ta sonde jusqu'à retrouver la même zone avant de valider.
      </p>

      <div className="game-panel">
        <div className="wave">
          {WAVE_HEIGHTS.map((h, i) => (
            <div key={i} className={`bar${listening ? " bar--live" : ""}`} style={{ height: `${h}%` }} />
          ))}
        </div>

        <div className="panel-row">
          <button type="button" className={`panel-btn${listening === "reference" ? " active" : ""}`} onClick={() => void listenTo("reference")}>
            <Volume2 className="icon" size={16} />
            Écouter la référence
          </button>
          {params.answerMode === "slider" && (
            <button type="button" className={`panel-btn${listening === "probe" ? " active" : ""}`} onClick={() => void listenTo("probe")}>
              <Headphones className="icon" size={16} />
              Écouter ta zone
            </button>
          )}
        </div>

        {params.answerMode === "slider" && <FrequencySlider valueHz={probeFreq} onChange={onProbeChange} />}
      </div>

      {!result && params.answerMode === "qcm" && exercise.options && (
        <QCM options={exercise.options} onSubmit={([optionId]) => void onSubmit({ optionId })} />
      )}

      {!result && params.answerMode === "slider" && (
        <button type="button" className="submit" onClick={() => void onSubmit({ frequencyHz: probeFreq })}>
          Valider ma réponse
        </button>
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
