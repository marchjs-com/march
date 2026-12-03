// Vibrato: pitch wobble from a delay whose length swings with an LFO (wet only). A delay d(t) = D + A·sin(2πft)
// shifts pitch by the ratio 1 − d'(t), at most 1 ± 2πfA, so A = (2^(cents/1200) − 1) / (2πf) gives exactly ± `depth` cents.
import { defineAudioEffect } from "../effect.ts";
import { stereoMod, type LfoShape } from "../lfo.ts";

/** Delay swing (s) for a pitch swing of ± cents at a rate (Hz). @tr ± cent perde salınımı için gecikme salınımı. */
export const vibratoSwing = (cents: number, rate: number): number => (2 ** (Math.abs(cents) / 1200) - 1) / (2 * Math.PI * Math.max(0.01, rate));

export const vibrato = defineAudioEffect({
  type: "vibrato",
  label: "Vibrato",
  group: "modulation",
  desc: "A singer's pitch wobble, from a gentle shimmer to a seasick warble.",
  defaults: { rate: 5.5, depth: 25, shape: "sine" as LfoShape, spread: 0 },
  params: {
    rate: { min: 0.1, max: 14, step: 0.05, unit: "Hz", log: true },
    depth: { min: 0, max: 100, step: 1, unit: "cents" },
    shape: { kind: "choice", options: ["sine", "triangle"], labels: ["Sine", "Triangle"] },
    spread: { min: 0, max: 180, step: 1, unit: "°", label: "Stereo phase" },
  },
  identity: (p) => p.depth <= 0,
  create(ctx, p) {
    const m = stereoMod(ctx, 0.3, p.shape, p.spread);
    const set = (q: typeof p, r = 0): void => {
      const swing = Math.min(0.25, vibratoSwing(q.depth, q.rate));
      // triangle: the slope is 4fA instead of 2πfA, scaled so the peak shift stays ± depth
      const a = q.shape === "triangle" ? (swing * Math.PI) / 2 : swing;
      m.sweep(Math.min(0.29, a + 0.002), Math.min(0.25, a), q.rate, r);
      m.shape(q.shape, q.spread);
      m.blend(null, r);
    };
    set(p);
    return { input: m.input, output: m.output, set, dispose: m.dispose };
  },
});
