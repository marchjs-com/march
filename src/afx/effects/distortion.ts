// Distortion: a WaveShaperNode (4× oversampled) with soft, hard, fuzz or tube curves, a DC blocker (the asymmetric
// curves add an offset) and a tone low-pass. The curve is `distortionCurve` (tone-kit), which node tests measure.
import { defineAudioEffect, glide, dbToGain } from "../effect.ts";
import { release } from "../lfo.ts";
import { biquad, distortionCurve, series, toneHz } from "./tone-kit.ts";

export type DistortionKind = "soft" | "hard" | "fuzz" | "tube";

export const distortion = defineAudioEffect({
  type: "distortion",
  label: "Distortion",
  group: "character",
  desc: "Grit and growl: soft or hard clipping, fuzz or tube warmth, with a tone control.",
  defaults: { kind: "tube" as DistortionKind, drive: 0.5, tone: 0.6, level: -6 },
  params: {
    kind: { kind: "choice", options: ["soft", "hard", "fuzz", "tube"], labels: ["Soft clip", "Hard clip", "Fuzz", "Tube"] },
    drive: { min: 0, max: 1, step: 0.01 },
    tone: { min: 0, max: 1, step: 0.01 },
    level: { min: -24, max: 6, step: 0.5, unit: "dB" },
  },
  create(ctx, p) {
    const input = ctx.createGain(), sh = ctx.createWaveShaper(), dc = biquad(ctx, "highpass", 20), lp = biquad(ctx, "lowpass", toneHz(p.tone)), out = ctx.createGain();
    sh.oversample = "4x";
    series(input, sh, dc, lp, out);
    let key = "";
    const set = (q: typeof p, r = 0): void => {
      const k = `${q.kind}|${q.drive}`;
      if (k !== key) { key = k; sh.curve = distortionCurve(q.kind, q.drive); }
      glide(lp.frequency, toneHz(q.tone), ctx, r);
      glide(out.gain, dbToGain(q.level), ctx, r);
    };
    set(p);
    return { input, output: out, set, dispose: () => release(input, sh, dc, lp, out) };
  },
});
