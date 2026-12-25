import { useEffect, useState, type ChangeEvent } from "react";
import { studioFonts, type StudioFont } from "../../api/studio";
import { transcribe } from "../../audio/hum/transcribe";
import { decodeHum, MAX_SECONDS } from "./decode";
import { HumResult, type Take } from "./HumResult";

const nextFrame = () => new Promise((done) => setTimeout(done, 30));

export function ComposePage() {
  const [take, setTake] = useState<Take | null>(null);
  const [status, setStatus] = useState("");
  const [fonts, setFonts] = useState<StudioFont[] | null>(null);
  useEffect(() => void studioFonts().then(setFonts), []);
  const choose = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setTake(null);
    setStatus("Analyse en cours…");
    try {
      const { channels, hum } = await decodeHum(file);
      await nextFrame();
      setTake({ channels, transcription: transcribe(hum) });
      setStatus("");
    } catch (error) {
      setStatus(error instanceof RangeError ? `Garde un extrait de moins de ${MAX_SECONDS / 60} minutes.` : "Ce fichier ne s'ouvre pas. Essaie un WAV, un MP3 ou un M4A.");
    }
  };
  return (
    <div className="exercise-page">
      <p className="exercise-crumb">Composer · étape 1</p>
      <h1 className="exercise-title">De ton fredonnement aux notes</h1>
      <p className="exercise-sub">
        Envoie un enregistrement où tu fredonnes une mélodie. Diapason trouve le tempo, la tonalité et les notes. Ton enregistrement reste dans ton navigateur.
      </p>
      <div className="own-tracks">
        <label className="btn-secondary">
          {take ? "Choisir un autre enregistrement" : "Choisir un enregistrement"}
          <input type="file" accept="audio/*,.wav,.mp3,.m4a" onChange={(e) => void choose(e)} />
        </label>
      </div>
      <p role="status">{status}</p>
      {take && <HumResult key={take.transcription.grid.origin} take={take} fonts={fonts} onFonts={setFonts} />}
    </div>
  );
}
