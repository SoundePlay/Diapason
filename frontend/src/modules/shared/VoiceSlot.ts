import type { Voice } from "../../audio/voices";

export class VoiceSlot<Mode extends string, V extends Voice> {
  private voice: V | null = null;
  private mode: Mode | null = null;

  play(mode: Mode, voice: V) {
    this.stop();
    this.voice = voice;
    this.mode = mode;
    voice.start();
  }

  stop() {
    this.voice?.stop();
    this.voice = null;
    this.mode = null;
  }

  holds(voice: V) {
    return this.voice === voice;
  }

  withVoice(mode: Mode, action: (voice: V) => void) {
    if (this.mode === mode && this.voice) action(this.voice);
  }
}
