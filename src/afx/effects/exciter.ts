// Harmonic exciter: the highs above `frequency` go through a soft saturator whose curve has its straight part taken
// out (only the harmonics it makes remain), are high-passed again (no low products, no DC) and mixed in under the
// untouched sound. Adds air and presence without raising the level the way an EQ boost does. `even` blends in the
// even (second) harmonics: warmer, tube-like. All the browser's own nodes (WaveShaper 4× oversampled).
import { defineAudioEffect, glide } from "../effect.ts";
import { release } from "../lfo.ts";

export interface ExciterParams { frequency: number; drive: number; even: number; mix: number }

/**
 * The saturator curve (n points over −1…1): tanh(k·x)/k − x (odd harmonics only, no straight part) plus even·(tanh(k·x)/k)²·k/2.
 * @tr Doyurucu eğrisi.
 */
export function exciterCurve(drive: number, even: number, n = 2049): Float32Array<ArrayBuffer> {
  const k = 1 + 8 * Math.min(1, Math.max(0, drive)), e = Math.min(1, Math.max(0, even)), c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1, t = Math.tanh(k * x) / k;
    c[i] = t - x + e * t * t * k / 2;
  }
  return c;
}

export const exciter = defineAudioEffect<ExciterParams>({
  type: "exciter",
  label: "Exciter",
  group: "mastering",
  desc: "Adds sparkle and presence with harmonics of the highs.",
  defaults: { frequency: 3500, drive: 0.5, even: 0.3, mix: 0.3 },
  params: {
    frequency: { min: 1000, max: 12000, step: 50, unit: "Hz", log: true },
    drive: { min: 0, max: 1, step: 0.01 },
    even: { min: 0, max: 1, step: 0.01, label: "Warmth" },
    mix: { min: 0, max: 1, step: 0.01, label: "Amount" },
  },
  identity: (p) => p.mix <= 0 || p.drive <= 0,
  create(ctx, p) {
    const input = ctx.createGain(), output = ctx.createGain(), wet = ctx.createGain(), shaper = ctx.createWaveShaper();
    const hp = [ctx.createBiquadFilter(), ctx.createBiquadFilter(), ctx.createBiquadFilter()] as const;
    for (const f of hp) { f.type = "highpass"; f.Q.value = 20 * Math.log10(Math.SQRT1_2); }
    shaper.oversample = "4x";
    input.connect(output);
    input.connect(hp[0]); hp[0].connect(hp[1]); hp[1].connect(shaper); shaper.connect(hp[2]); hp[2].connect(wet); wet.connect(output);
    let curve = "";
    const set = (q: ExciterParams, r = 0): void => {
      for (const f of hp) glide(f.frequency, q.frequency, ctx, r);
      // the harmonics are small: the mix is scaled so 1 is strong but not harsh
      glide(wet.gain, Math.max(0, q.mix) * 4, ctx, r);
      const key = `${q.drive}|${q.even}`;
      if (key !== curve) { shaper.curve = exciterCurve(q.drive, q.even); curve = key; }
    };
    set(p);
    return { input, output, set, dispose: () => release(input, output, wet, shaper, ...hp) };
  },
});
