// Hum removal: mains hum is the mains frequency (50 Hz in most of the world, 60 Hz in the Americas and parts of Asia)
// and its harmonics. A series of the browser's own notch filters (the equalizer's band series: values glide, a changed
// harmonic count crossfades to a new series), one per harmonic, `q` wide (higher = narrower, keeps more of the music).
import { defineAudioEffect, type EffectNode } from "../effect.ts";
import { eq, type EqParams } from "./eq.ts";

export interface HumParams { mains: "50" | "60"; harmonics: number; q: number }

/** The notch bands of a hum setting (as EQ bands). @tr Bir uğultu ayarının çentik bantları. */
export const humBands = (p: HumParams): EqParams => {
  const f = p.mains === "60" ? 60 : 50, n = Math.max(1, Math.min(8, Math.round(p.harmonics)));
  return { bands: Array.from({ length: n }, (_, i) => ({ type: "notch" as const, freq: f * (i + 1), gain: 0, q: Math.max(1, p.q) })), output: 0 };
};

export const hum = defineAudioEffect<HumParams>({
  type: "hum",
  label: "Hum removal",
  group: "repair",
  desc: "Removes mains hum (50 / 60 Hz) and its harmonics.",
  defaults: { mains: "50", harmonics: 4, q: 30 },
  params: {
    mains: { kind: "choice", options: ["50", "60"], labels: ["50 Hz", "60 Hz"] },
    harmonics: { min: 1, max: 8, step: 1 },
    q: { min: 5, max: 100, step: 1, log: true, label: "Narrowness" },
  },
  create(ctx, p) {
    const n = eq.def.create(ctx, humBands(p)) as EffectNode<EqParams>;
    return { input: n.input, output: n.output, set: (q, r) => n.set(humBands(q), r), dispose: () => n.dispose() };
  },
});
