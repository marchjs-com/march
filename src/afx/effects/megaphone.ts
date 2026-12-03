// Megaphone: a horn's narrow, honky band (steep cuts, a strong resonance) and a clipping amplifier.
import { defineAudioEffect, glide, dbToGain } from "../effect.ts";
import { channels, release } from "../lfo.ts";
import { biquad, distortionCurve, series } from "./tone-kit.ts";

export const megaphone = defineAudioEffect({
  type: "megaphone",
  label: "Megaphone",
  group: "character",
  desc: "Bullhorn: honky, narrow and loud.",
  defaults: { drive: 0.5, tone: 1800, level: -3 },
  params: {
    drive: { min: 0, max: 1, step: 0.01 },
    tone: { min: 800, max: 3500, step: 10, unit: "Hz", log: true, label: "Horn" },
    level: { min: -24, max: 6, step: 0.5, unit: "dB" },
  },
  create(ctx, p) {
    const input = channels(ctx, 1), hp1 = biquad(ctx, "highpass", 550, -3.01), hp2 = biquad(ctx, "highpass", 550, -3.01);
    const horn = biquad(ctx, "peaking", p.tone, 1.4, 9), sh = ctx.createWaveShaper(), lp1 = biquad(ctx, "lowpass", 4500, -3.01), lp2 = biquad(ctx, "lowpass", 4500, -3.01);
    const out = ctx.createGain();
    series(input, hp1, hp2, horn, sh, lp1, lp2, out);
    let drive = -1;
    const set = (q: typeof p, r = 0): void => {
      glide(horn.frequency, q.tone, ctx, r);
      if (q.drive !== drive) { drive = q.drive; sh.curve = distortionCurve("hard", 0.25 + 0.6 * q.drive); }
      glide(out.gain, dbToGain(q.level), ctx, r);
    };
    set(p);
    return { input, output: out, set, dispose: () => release(input, hp1, hp2, horn, sh, lp1, lp2, out) };
  },
});
