// Cassette: wow & flutter (one swinging delay, both channels like the tape), tape saturation, the high-frequency loss
// of a worn head, a little head bump in the lows and seeded hiss.
import { defineAudioEffect, glide } from "../effect.ts";
import { release } from "../lfo.ts";
import { biquad, bufferOf, distortionCurve, loopSource, series, whiteNoise, wobble } from "./tone-kit.ts";
import { clamp } from "../../core/util.ts";

export const cassette = defineAudioEffect({
  type: "cassette",
  label: "Cassette",
  group: "character",
  desc: "A mixtape: warm saturation, wobble, softer highs and hiss.",
  defaults: { wow: 0.3, flutter: 0.3, saturation: 0.35, tone: 0.4, hiss: 0.2 },
  params: {
    wow: { min: 0, max: 1, step: 0.01 },
    flutter: { min: 0, max: 1, step: 0.01 },
    saturation: { min: 0, max: 1, step: 0.01 },
    tone: { min: 0, max: 1, step: 0.01, label: "High loss" },
    hiss: { min: 0, max: 1, step: 0.01 },
  },
  create(ctx, p) {
    const input = ctx.createGain(), wob = wobble(ctx, 0.7, 11), sh = ctx.createWaveShaper(), bump = biquad(ctx, "peaking", 90, 1, 2);
    const lp = biquad(ctx, "lowpass", 12000, -3.01), out = ctx.createGain();
    series(input, wob.node, sh, bump, lp, out);
    const hp = biquad(ctx, "highpass", 3000), hg = ctx.createGain();
    const src = loopSource(ctx, bufferOf(ctx, whiteNoise(ctx.sampleRate, 4, 3)), hp);
    series(hp, hg, out);
    let sat = -1;
    const set = (q: typeof p, r = 0): void => {
      wob.set(q.wow * 30, q.flutter * 10, r);
      if (q.saturation !== sat) { sat = q.saturation; sh.curve = distortionCurve("tape", 0.1 + 0.5 * q.saturation); }
      glide(lp.frequency, 18000 * Math.pow(0.2, clamp(q.tone, 0, 1)), ctx, r);
      glide(hg.gain, 0.02 * q.hiss * q.hiss, ctx, r);
    };
    set(p);
    return { input, output: out, set, dispose: () => { wob.dispose(); release(src, input, sh, bump, lp, out, hp, hg); } };
  },
});
