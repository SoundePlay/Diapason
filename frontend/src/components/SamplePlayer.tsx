import { useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { useAudioEngine } from "../audio/useAudioEngine";

/** Custom Web Audio API player for a static audio file (modules 1-4) — a
 * plain <audio> tag would work for playback alone, but every player in
 * Diapason goes through the same AudioContext graph so effects/metering
 * can be layered on later without swapping the playback mechanism. */
export function SamplePlayer({ url }: { url: string }) {
  const engine = useAudioEngine();
  const [playing, setPlaying] = useState(false);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);

  async function toggle() {
    if (playing) {
      sourceRef.current?.stop();
      sourceRef.current = null;
      setPlaying(false);
      return;
    }
    await engine.ensureContext();
    const buffer = await engine.loadMusicBuffer(url);
    const source = engine.context.createBufferSource();
    source.buffer = buffer;
    source.connect(engine.context.destination);
    source.onended = () => setPlaying(false);
    source.start();
    sourceRef.current = source;
    setPlaying(true);
  }

  return (
    <button type="button" className={`panel-btn${playing ? " active" : ""}`} onClick={() => void toggle()}>
      {playing ? <Pause className="icon" size={16} /> : <Play className="icon" size={16} />}
      {playing ? "En lecture…" : "Écouter l'extrait"}
    </button>
  );
}
