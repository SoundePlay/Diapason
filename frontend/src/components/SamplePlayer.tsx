import { Pause, Play } from "lucide-react";
import { renderExtract, type ExtractParams } from "../audio/extracts";
import { useAudioEngine } from "../audio/useAudioEngine";
import type { Voice } from "../audio/voices";
import { useVoicePlayer } from "../modules/shared/useVoicePlayer";
import { PanelButton } from "./PanelButton";

function oneShot(ctx: AudioContext, buffer: AudioBuffer, onEnded: (voice: Voice) => void): Voice {
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(ctx.destination);
  const voice = { start: () => source.start(), stop: () => source.stop() };
  source.onended = () => onEnded(voice);
  return voice;
}

export function SamplePlayer({ url, params }: { url?: string; params?: ExtractParams }) {
  const engine = useAudioEngine();
  const player = useVoicePlayer<"sample">();
  const playing = player.mode === "sample";

  async function toggle() {
    if (playing) return player.stop();
    await engine.ensureContext();
    const buffer = url ? await engine.loadMusicBuffer(url) : await renderExtract(params!);
    player.play("sample", oneShot(engine.context, buffer, player.release));
  }

  return <PanelButton active={playing} icon={playing ? Pause : Play} label={playing ? "En lecture…" : "Écouter l'extrait"} onClick={() => void toggle()} />;
}
