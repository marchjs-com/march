// AM radio: the narrow band of a medium-wave set, slight overdriven-speaker distortion, a slow fading of the signal
// and static (seeded band-passed noise, so a render is reproducible).
import { defineAudioEffect, glide } from "../effect.ts";
import { channels, lfo, release } from "../lfo.ts";
import { biquad, bufferOf, distortionCurve, loopSource, series, whiteNoise } from "./tone-kit.ts";
import { clamp } from "../../core/util.ts";

export const radio = defineAudioEffect({
  type: "radio",
  label: "AM radio",
  group: "character",
  desc: "An old medium-wave set: narrow, crackly, gently fading.",
  defaults: { tone: 0.5, static: 0.25, distortion: 0.3, fading: 0.3 },
  params: {
    tone: { min: 0, max: 1, step: 0.01 },
    static: { min: 0, max: 1, step: 0.01 },
    distortion: { min: 0, max: 1, step: 0.01 },
    fading: { min: 0, max: 1, step: 0.01 },
  },
  create(ctx, p) {
    const input = channels(ctx, 1), hp = biquad(ctx, "highpass", 180, -3.01), lp1 = biquad(ctx, "lowpass", 4500, -3.01), lp2 = biquad(ctx, "lowpass", 4500, -3.01);
    const sh = ctx.createWaveShaper(), am = ctx.createGain(), depth = ctx.createGain(), out = ctx.createGain();
    const fade = lfo(ctx, "sine", 0, 0.17);
    series(input, hp, lp1, lp2, sh, am, out);
    fade.connect(depth); depth.connect(am.gain);
    const bp = biquad(ctx, "bandpass", 2200, 0.6), st = ctx.createGain();
    const src = loopSource(ctx, bufferOf(ctx, whiteNoise(ctx.sampleRate, 3, 7, 1)), bp);
    series(bp, st, out);
    let dist = -1;
    const set = (q: typeof p, r = 0): void => {
      const hz = 2500 * Math.pow(2.8, clamp(q.tone, 0, 1));
      glide(lp1.frequency, hz, ctx, r); glide(lp2.frequency, hz, ctx, r);
      if (q.distortion !== dist) { dist = q.distortion; sh.curve = distortionCurve("soft", 0.2 + 0.6 * q.distortion); }
      const d = 0.35 * clamp(q.fading, 0, 1);
      glide(am.gain, 1 - d, ctx, r); glide(depth.gain, d, ctx, r);
      glide(st.gain, 0.12 * q.static * q.static, ctx, r);
    };
    set(p);
    return { input, output: out, set, dispose: () => release(src, fade, input, hp, lp1, lp2, sh, am, depth, bp, st, out) };
  },
});
