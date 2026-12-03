// Speech clarity (accessibility): makes voices easier to follow without noise-reduction artefacts. Band-limits to the
// speech range (24 dB/oct high-pass, 12 dB/oct low-pass), cuts low-mid mud, lifts presence (consonants), then evens the
// level with gentle compression and make-up gain. One `amount` knob scales the EQ moves and the compression together.
// Built from the parametric EQ (glides in place) and the browser's compressor.
import { defineAudioEffect, glide, dbToGain } from "../effect.ts";
import { eq, type EqBand } from "./eq.ts";
import { clamp } from "../../core/util.ts";

export interface ClarityParams { amount: number; lowCut: number; highCut: number; presence: number }

/** The EQ bands of a clarity setting (the effect plays exactly these). @tr Bir netlik ayarının EQ bantları. */
export function clarityBands(p: ClarityParams): EqBand[] {
  const a = clamp(p.amount, 0, 1);
  return [
    // 4th-order Butterworth high-pass: two sections, q 0.541 and 1.307
    { type: "highpass", freq: p.lowCut, gain: 0, q: 0.5412 },
    { type: "highpass", freq: p.lowCut, gain: 0, q: 1.3066 },
    { type: "peaking", freq: 300, gain: -3 * a, q: 1.2 },
    { type: "peaking", freq: p.presence, gain: 6 * a, q: 0.9 },
    { type: "lowpass", freq: p.highCut, gain: 0, q: 0.7071 },
  ];
}

/** Compressor settings of an amount: threshold, ratio, make-up (dB). @tr Bir miktarın kompresör ayarları. */
export function clarityDynamics(amount: number): { threshold: number; ratio: number; makeup: number } {
  const a = clamp(amount, 0, 1);
  return { threshold: -18 - 12 * a, ratio: 1 + 2.5 * a, makeup: 4 * a };
}

export const clarity = defineAudioEffect<ClarityParams>({
  type: "clarity",
  label: "Speech clarity",
  group: "access",
  desc: "Makes voices clearer: speech band, presence lift and gentle levelling.",
  defaults: { amount: 0.6, lowCut: 120, highCut: 9000, presence: 2800 },
  params: {
    amount: { min: 0, max: 1, step: 0.01 },
    lowCut: { min: 40, max: 300, step: 1, unit: "Hz", log: true },
    highCut: { min: 4000, max: 16000, step: 100, unit: "Hz", log: true },
    presence: { min: 1500, max: 5000, step: 10, unit: "Hz", log: true },
  },
  async create(ctx, p) {
    const tone = await eq.def.create(ctx, { bands: clarityBands(p), output: 0 });
    const c = ctx.createDynamicsCompressor(), g = ctx.createGain();
    tone.output.connect(c); c.connect(g);
    c.knee.value = 12; c.attack.value = 0.005; c.release.value = 0.15;
    const set = (q: ClarityParams, r = 0): void => {
      tone.set({ bands: clarityBands(q), output: 0 }, r);
      const d = clarityDynamics(q.amount);
      glide(c.threshold, d.threshold, ctx, r); glide(c.ratio, d.ratio, ctx, r); glide(g.gain, dbToGain(d.makeup), ctx, r);
    };
    set(p);
    return {
      input: tone.input, output: g, set,
      reduction: () => c.reduction,
      dispose: () => { tone.dispose(); c.disconnect(); g.disconnect(); },
    };
  },
});
