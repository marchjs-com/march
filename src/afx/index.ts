// march/afx: audio effects on Web Audio. A chain is plain JSON (`[{ type, params, on?, mix? }]`), each effect its own
// module (march/afx/effects/<name>, registering itself), run between two nodes by effectChain() — for a <video> or
// <audio>, between the two ends of march/audio's mediaChain(el).
//   import { effectChain } from "march/afx";
//   import { compressor } from "march/afx/effects/compressor";
//   const chain = effectChain(ctx, { input, output, effects: () => [compressor({ threshold: -20 })] });
// Plugin point: defineAudioEffect({ type, label, group, defaults, params, create(ctx, p) { … } }).
export {
  defineAudioEffect, audioEffectDef, audioEffectTypes, audioEffectLoader, ensureAudioEffects, glide, dbToGain, gainToDb,
  type AudioEffect, type AudioEffectDef, type AudioParamSpec, type AudioNumberParam, type AudioChoiceParam, type AudioBoolParam,
  type AudioDataParam, type AudioGroup, type EffectNode, type EffectList,
} from "./effect.ts";
export { effectChain, type EffectChain } from "./chain.ts";
export { workletNode, loadProcessor, processorSource, type Helpers } from "./worklet.ts";
