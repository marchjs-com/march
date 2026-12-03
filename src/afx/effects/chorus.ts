// Chorus: a copy of the sound delayed 5–40 ms by a slowly swinging amount, per channel, the right swing `spread`
// degrees ahead of the left — the copies drift in pitch and time against the dry sound, thickening it.
import { defineAudioEffect } from "../effect.ts";
import { stereoMod } from "../lfo.ts";

export const chorus = defineAudioEffect({
  type: "chorus",
  label: "Chorus",
  group: "modulation",
  desc: "Thickens the sound with gently drifting copies, wide across the stereo field.",
  defaults: { rate: 0.8, depth: 3, delay: 14, spread: 90, blend: 0.6 },
  params: {
    rate: { min: 0.05, max: 5, step: 0.01, unit: "Hz", log: true },
    depth: { min: 0, max: 10, step: 0.1, unit: "ms" },
    delay: { min: 5, max: 40, step: 0.5, unit: "ms" },
    spread: { min: 0, max: 180, step: 1, unit: "°", label: "Stereo phase" },
    blend: { min: 0, max: 1, step: 0.01, label: "Wet blend" },
  },
  identity: (p) => p.blend <= 0,
  create(ctx, p) {
    const m = stereoMod(ctx, 0.06, "sine", p.spread);
    const set = (q: typeof p, r = 0): void => {
      const base = q.delay / 1000;
      m.sweep(base, Math.min(q.depth / 2000, base - 0.001), q.rate, r);
      m.shape("sine", q.spread);
      m.blend(q.blend, r);
    };
    set(p);
    return { input: m.input, output: m.output, set, dispose: m.dispose };
  },
});
