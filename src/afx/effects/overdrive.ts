// Overdrive: the warm, touch-sensitive breakup of a pushed amp. Low end tightened, a mid hump before an asymmetric
// diode curve (even harmonics), then a tone low-pass.
import { defineAudioEffect, glide, dbToGain } from "../effect.ts";
import { release } from "../lfo.ts";
import { biquad, distortionCurve, series, toneHz } from "./tone-kit.ts";

export const overdrive = defineAudioEffect({
  type: "overdrive",
  label: "Overdrive",
  group: "character",
  desc: "Warm amp breakup with a mid push.",
  defaults: { drive: 0.4, tone: 0.5, level: -4 },
  params: {
    drive: { min: 0, max: 1, step: 0.01 },
    tone: { min: 0, max: 1, step: 0.01 },
    level: { min: -24, max: 6, step: 0.5, unit: "dB" },
  },
  create(ctx, p) {
    const hp = biquad(ctx, "highpass", 120), mid = biquad(ctx, "peaking", 720, 0.8, 6), sh = ctx.createWaveShaper();
    const dc = biquad(ctx, "highpass", 20), lp = biquad(ctx, "lowpass", toneHz(p.tone)), out = ctx.createGain();
    sh.oversample = "4x";
    series(hp, mid, sh, dc, lp, out);
    let drive = -1;
    const set = (q: typeof p, r = 0): void => {
      if (q.drive !== drive) { drive = q.drive; sh.curve = distortionCurve("diode", 0.15 + 0.85 * q.drive); }
      glide(lp.frequency, toneHz(q.tone), ctx, r);
      glide(out.gain, dbToGain(q.level), ctx, r);
    };
    set(p);
    return { input: hp, output: out, set, dispose: () => release(hp, mid, sh, dc, lp, out) };
  },
});
