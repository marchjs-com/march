// Flanger: a very short delay (0.5–10 ms) swept from almost nothing to twice its length and mixed with the dry sound,
// a comb filter whose teeth glide up and down; feedback sharpens it (negative: hollow). With feedback ≠ 0 the browser
// keeps a looped delay at ≥ 128 frames (2.7 ms at 48 kHz), so the sweep's floor rises a little.
import { defineAudioEffect } from "../effect.ts";
import { stereoMod } from "../lfo.ts";

export const flanger = defineAudioEffect({
  type: "flanger",
  label: "Flanger",
  group: "modulation",
  desc: "A sweeping jet-plane comb, from subtle to metallic.",
  defaults: { rate: 0.25, depth: 0.8, delay: 3, feedback: 0.5, spread: 0, blend: 1 },
  params: {
    rate: { min: 0.02, max: 5, step: 0.01, unit: "Hz", log: true },
    depth: { min: 0, max: 1, step: 0.01 },
    delay: { min: 0.5, max: 10, step: 0.1, unit: "ms" },
    feedback: { min: -0.95, max: 0.95, step: 0.01, centered: true },
    spread: { min: 0, max: 180, step: 1, unit: "°", label: "Stereo phase" },
    blend: { min: 0, max: 1, step: 0.01, label: "Wet blend" },
  },
  identity: (p) => p.blend <= 0,
  create(ctx, p) {
    const m = stereoMod(ctx, 0.03, "triangle", p.spread);
    const set = (q: typeof p, r = 0): void => {
      const base = q.delay / 1000;
      m.sweep(base, q.depth * base * 0.95, q.rate, r);
      m.shape("triangle", q.spread);
      m.feedback(q.feedback, r);
      m.blend(q.blend, r);
    };
    set(p);
    return { input: m.input, output: m.output, set, dispose: m.dispose };
  },
});
