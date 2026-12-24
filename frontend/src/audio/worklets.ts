import workletUrl from "./worklets/index.js?worker&url";

const loaded = new WeakMap<BaseAudioContext, Promise<void>>();

export function loadWorklets(ctx: BaseAudioContext): Promise<void> {
  let module = loaded.get(ctx);
  if (!module) {
    module = ctx.audioWorklet.addModule(workletUrl);
    loaded.set(ctx, module);
  }
  return module;
}
