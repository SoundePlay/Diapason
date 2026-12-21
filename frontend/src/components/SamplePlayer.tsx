import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { useAudioEngine } from "../audio/useAudioEngine";
import { renderExtract, type ExtractParams } from "../audio/extracts";

/** Plays an extract for modules 1-4: a static file (`url`) or one synthesized
 * in the browser from exercise params. Goes through the shared AudioContext. */
export function SamplePlayer({ url, params }: { url?: string; params?: ExtractParams }) {
  const engine = useAudioEngine();
  const [playing, setPlaying] = useState(false);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);

  useEffect(() => () => sourceRef.current?.stop(), []);

  async function toggle() {
    if (playing) {
      sourceRef.current?.stop();
      sourceRef.current = null;
      setPlaying(false);
      return;
    }
    await engine.ensureContext();
    const buffer = url ? await engine.loadMusicBuffer(url) : await renderExtract(params!);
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
