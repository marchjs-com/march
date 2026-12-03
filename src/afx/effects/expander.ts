// Downward expander: below the threshold, every dB quieter becomes `ratio` dB quieter (at most `range`): a gentle gate
// for room tone and bleed. An AudioWorklet around `expanderDsp` and the shared envelope helpers.
import { defineAudioEffect } from "../effect.ts";
import { envelopeEffect, type Envelope } from "./envelope.ts";

export interface ExpanderParams { threshold: number; ratio: number; range: number; attack: number; release: number }
interface ExpanderState { lv: Float32Array; e: Float64Array }

/** One block of expansion; returns the deepest gain in dB (≤ 0). */
export function expanderDsp(ins: readonly Float32Array[], outs: Float32Array[], n: number, p: ExpanderParams, st: Partial<ExpanderState>, sr: number, h: Envelope): number {
  if (!st.lv || st.lv.length < n) { st.lv = new Float32Array(n); st.e ??= new Float64Array(1); }
  const s = st as ExpanderState, lv = s.lv;
  h.peakLevel(ins, lv, n);
  h.follow(lv, n, h.envCoef(p.attack, sr), h.envCoef(p.release, sr), s.e, 0);
  const k = Math.max(1, p.ratio) - 1, range = Math.min(0, p.range);
  let min = 0;
  for (let i = 0; i < n; i++) {
    const db = 20 * Math.log10(Math.max(1e-9, lv[i]!));
    const gdb = db < p.threshold ? Math.max(range, (db - p.threshold) * k) : 0;
    if (gdb < min) min = gdb;
    lv[i] = Math.pow(10, gdb / 20);
  }
  h.applyGain(ins, outs, lv, n);
  return min;
}

export const expander = defineAudioEffect<ExpanderParams>({
  type: "expander",
  label: "Expander",
  group: "dynamics",
  desc: "Makes quiet parts quieter: softer than a gate.",
  defaults: { threshold: -40, ratio: 2, range: -40, attack: 0.005, release: 0.12 },
  params: {
    threshold: { min: -90, max: 0, step: 0.5, unit: "dB" },
    ratio: { min: 1, max: 10, step: 0.1, unit: ":1" },
    range: { min: -80, max: 0, step: 1, unit: "dB" },
    attack: { min: 0.0005, max: 0.1, step: 0.0005, unit: "s", log: true },
    release: { min: 0.01, max: 2, step: 0.01, unit: "s", log: true },
  },
  identity: (p) => p.ratio <= 1 || p.range >= 0,
  create: (ctx, p) => envelopeEffect(ctx, "expander", { expanderDsp }, p),
});
