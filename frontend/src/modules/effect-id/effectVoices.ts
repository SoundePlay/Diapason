import type { EffectSpec } from "../../api/types";
import { createDistortion, createReverb } from "../../audio/effects";
import { CompressedVoice, FilteredVoice, GatedVoice, InsertVoice, type Voice } from "../../audio/voices";

export const dryVoice = (ctx: AudioContext, buffer: AudioBuffer): Voice => new InsertVoice(ctx, buffer, ctx.createGain());

export function processedVoice(ctx: AudioContext, buffer: AudioBuffer, fx: EffectSpec): Voice {
  switch (fx.kind) {
    case "none":
      return dryVoice(ctx, buffer);
    case "eq":
      return new FilteredVoice(ctx, buffer, fx);
    case "compression":
      return new CompressedVoice(ctx, buffer, fx);
    case "gate":
      return new GatedVoice(ctx, buffer, fx);
    case "distortion":
      return new InsertVoice(ctx, buffer, createDistortion(ctx, fx.amount));
    case "reverb":
      return new InsertVoice(ctx, buffer, createReverb(ctx, fx.decaySec, fx.wet));
  }
}
