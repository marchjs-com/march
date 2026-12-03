// De-esser: the band above `frequency` (a Linkwitz-Riley split: the two bands sum to a flat all-pass) is pulled down to the threshold, by at most `range` dB, only while it is loud (sibilance). `listen` solos the
// band to find the hiss. An AudioWorklet around `deesserDsp` and the shared envelope helpers.
import { defineAudioEffect } from "../effect.ts";
import { envelopeEffect, type Envelope } from "./envelope.ts";

export interface DeesserParams { frequency: number; threshold: number; range: number; listen: boolean }
interface DeesserState { f: number; c: Float64Array; z: Float64Array; hb: Float32Array; lb: Float32Array; lv: Float32Array; e: Float64Array }

/** One block of de-essing; returns the deepest band reduction in dB (≤ 0). */
export function deesserDsp(ins: readonly Float32Array[], outs: Float32Array[], n: number, p: DeesserParams, st: Partial<DeesserState>, sr: number, h: Envelope): number {
  const C = outs.length;
  if (st.f !== p.frequency || !st.z || st.z.length < C * 8) {
    // Linkwitz-Riley 4th order: two Butterworth high-passes (the band) and two low-passes (the rest) sum to an all-pass
    const w = 2 * Math.PI * Math.min(Math.max(p.frequency, 500), sr * 0.45) / sr, cw = Math.cos(w), al = Math.sin(w) / (2 * Math.SQRT1_2), a0 = 1 + al;
    st.c = Float64Array.of((1 + cw) / 2 / a0, -(1 + cw) / a0, (1 + cw) / 2 / a0, (1 - cw) / 2 / a0, (1 - cw) / a0, (1 - cw) / 2 / a0, -2 * cw / a0, (1 - al) / a0);
    if (!st.z || st.z.length < C * 8) st.z = new Float64Array(C * 8);
    st.f = p.frequency;
  }
  if (!st.hb || st.hb.length < C * n) { st.hb = new Float32Array(C * n); st.lb = new Float32Array(C * n); st.lv = new Float32Array(n); st.e ??= new Float64Array(1); }
  const s = st as DeesserState, k = s.c, z = s.z, hb = s.hb, lb = s.lb, lv = s.lv;
  const h0 = k[0]!, h1 = k[1]!, l0 = k[3]!, l1 = k[4]!, a1 = k[6]!, a2 = k[7]!;
  lv.fill(0, 0, n);
  for (let c = 0; c < C; c++) {
    const x = ins[c] ?? ins[0], o = c * 8;
    for (let i = 0; i < n; i++) {
      // two high-pass sections (b0 = b2 = h0, b1 = h1) → v, two low-pass sections (b0 = b2 = l0, b1 = l1) → u
      let v = x ? x[i]! : 0, u = v, y = h0 * v + z[o]!;
      z[o] = h1 * v - a1 * y + z[o + 1]!; z[o + 1] = h0 * v - a2 * y; v = y;
      y = h0 * v + z[o + 2]!; z[o + 2] = h1 * v - a1 * y + z[o + 3]!; z[o + 3] = h0 * v - a2 * y; v = y;
      y = l0 * u + z[o + 4]!; z[o + 4] = l1 * u - a1 * y + z[o + 5]!; z[o + 5] = l0 * u - a2 * y; u = y;
      y = l0 * u + z[o + 6]!; z[o + 6] = l1 * u - a1 * y + z[o + 7]!; z[o + 7] = l0 * u - a2 * y; u = y;
      hb[c * n + i] = v; lb[c * n + i] = u;
      const a = Math.abs(v); if (a > lv[i]!) lv[i] = a;
    }
  }
  h.follow(lv, n, h.envCoef(0.0005, sr), h.envCoef(0.06, sr), s.e, 0);
  const range = Math.max(0, p.range);
  let most = 0;
  for (let i = 0; i < n; i++) {
    const gr = Math.min(range, Math.max(0, 20 * Math.log10(Math.max(1e-9, lv[i]!)) - p.threshold));
    if (gr > most) most = gr;
    lv[i] = Math.pow(10, -gr / 20);
  }
  for (let c = 0; c < C; c++) {
    const y = outs[c]!;
    for (let i = 0; i < n; i++) {
      const band = hb[c * n + i]!;
      y[i] = p.listen ? band : lb[c * n + i]! + band * lv[i]!;
    }
  }
  return -most;
}

export const deesser = defineAudioEffect<DeesserParams>({
  type: "deesser",
  label: "De-esser",
  group: "speech",
  desc: "Tames harsh s and sh sounds.",
  defaults: { frequency: 6000, threshold: -30, range: 8, listen: false },
  params: {
    frequency: { min: 4000, max: 10000, step: 50, unit: "Hz", log: true },
    threshold: { min: -60, max: 0, step: 0.5, unit: "dB" },
    range: { min: 0, max: 24, step: 0.5, unit: "dB" },
    listen: { kind: "bool", label: "Listen to the band" },
  },
  identity: (p) => p.range <= 0 && !p.listen,
  create: (ctx, p) => envelopeEffect(ctx, "deesser", { deesserDsp }, p),
});
