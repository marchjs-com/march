// Compressor: the browser's own DynamicsCompressorNode, with make-up gain and a gain-reduction reading.
import { defineAudioEffect, glide, dbToGain } from "../effect.ts";

export const compressor = defineAudioEffect({
  type: "compressor",
  label: "Compressor",
  group: "dynamics",
  desc: "Evens out loud and quiet parts.",
  defaults: { threshold: -24, ratio: 4, knee: 6, attack: 0.01, release: 0.2, makeup: 0 },
  params: {
    threshold: { min: -60, max: 0, step: 0.5, unit: "dB" },
    ratio: { min: 1, max: 20, step: 0.1, unit: ":1" },
    knee: { min: 0, max: 40, step: 0.5, unit: "dB" },
    attack: { min: 0, max: 1, step: 0.001, unit: "s", log: true },
    release: { min: 0.01, max: 1, step: 0.01, unit: "s", log: true },
    makeup: { min: 0, max: 24, step: 0.5, unit: "dB" },
  },
  identity: (p) => p.ratio <= 1 && !p.makeup,
  create(ctx, p) {
    const c = ctx.createDynamicsCompressor(), g = ctx.createGain();
    c.connect(g);
    const set = (q: typeof p, r = 0): void => {
      glide(c.threshold, q.threshold, ctx, r); glide(c.ratio, q.ratio, ctx, r); glide(c.knee, q.knee, ctx, r);
      glide(c.attack, q.attack, ctx, r); glide(c.release, q.release, ctx, r); glide(g.gain, dbToGain(q.makeup), ctx, r);
    };
    set(p);
    return { input: c, output: g, set, reduction: () => c.reduction, dispose: () => { c.disconnect(); g.disconnect(); } };
  },
});
