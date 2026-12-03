// Telephone: a mono voice squeezed into the phone band (steep high- and low-pass), a presence bump and a touch of
// saturation from the tiny speaker.
import { defineAudioEffect, glide } from "../effect.ts";
import { channels, release } from "../lfo.ts";
import { biquad, distortionCurve, series } from "./tone-kit.ts";

export const telephone = defineAudioEffect({
  type: "telephone",
  label: "Telephone",
  group: "character",
  desc: "A voice on the other end of the line.",
  defaults: { low: 300, high: 3400, drive: 0.25 },
  params: {
    low: { min: 100, max: 1000, step: 10, unit: "Hz", log: true, label: "Low cut" },
    high: { min: 1500, max: 8000, step: 10, unit: "Hz", log: true, label: "High cut" },
    drive: { min: 0, max: 1, step: 0.01 },
  },
  create(ctx, p) {
    const input = channels(ctx, 1), hp1 = biquad(ctx, "highpass", p.low, -3.01), hp2 = biquad(ctx, "highpass", p.low, -3.01);
    const lp1 = biquad(ctx, "lowpass", p.high, -3.01), lp2 = biquad(ctx, "lowpass", p.high, -3.01), bump = biquad(ctx, "peaking", 1500, 1, 4);
    const sh = ctx.createWaveShaper(), out = ctx.createGain();
    out.gain.value = 0.8;
    series(input, hp1, hp2, lp1, lp2, bump, sh, out);
    let drive = -1;
    const set = (q: typeof p, r = 0): void => {
      for (const f of [hp1, hp2]) glide(f.frequency, q.low, ctx, r);
      for (const f of [lp1, lp2]) glide(f.frequency, Math.max(q.high, q.low * 1.5), ctx, r);
      glide(bump.frequency, Math.sqrt(q.low * q.high) * 1.5, ctx, r);
      if (q.drive !== drive) { drive = q.drive; sh.curve = distortionCurve("soft", q.drive * 0.6); }
    };
    set(p);
    return { input, output: out, set, dispose: () => release(input, hp1, hp2, lp1, lp2, bump, sh, out) };
  },
});
