import type { FrequencyIdParams } from "../../api/types";
import type { AudioEngine } from "../../audio/AudioEngine";
import { FilteredVoice } from "../../audio/voices";

export type Listen = "reference" | "probe";

export class ProbeComparison {
  private reference: FilteredVoice | null = null;
  private probe: FilteredVoice | null = null;
  private probeHz: number;

  constructor(initialProbeHz: number) {
    this.probeHz = initialProbeHz;
  }

  private createVoice(ctx: AudioContext, buffer: AudioBuffer, params: FrequencyIdParams, frequencyHz: number) {
    const voice = new FilteredVoice(ctx, buffer, { type: params.filterType, frequencyHz, gainDb: params.gainDb, q: params.qFactor });
    voice.start();
    voice.setMuted(true);
    return voice;
  }

  private async load(engine: AudioEngine, params: FrequencyIdParams) {
    await engine.ensureContext();
    if (this.reference) return;
    const buffer = params.noiseType === "music" && params.sourceUrl ? await engine.loadMusicBuffer(params.sourceUrl) : engine.getPinkNoiseBuffer();
    this.reference = this.createVoice(engine.context, buffer, params, params.centerFreqHz);
    this.probe = this.createVoice(engine.context, buffer, params, this.probeHz);
  }

  async listen(engine: AudioEngine, params: FrequencyIdParams, which: Listen) {
    await this.load(engine, params);
    this.reference?.setMuted(which !== "reference");
    this.probe?.setMuted(which !== "probe");
  }

  tune(frequencyHz: number) {
    this.probeHz = frequencyHz;
    this.probe?.setFilter({ frequencyHz });
  }

  stop() {
    this.reference?.stop();
    this.probe?.stop();
    this.reference = null;
    this.probe = null;
  }
}
