// Brickwall look-ahead limiter: the sound is delayed by the look-ahead, the gain needed by every sample is known that
// far in advance; a sliding minimum, a release and a box ramp as long as the look-ahead make a smooth gain that never
// lets a sample over the ceiling. Optional true-peak estimate: 4× windowed-sinc interpolation between samples.
// Latency: look-ahead + 3 samples.
import { defineAudioEffect } from "../effect.ts";
import { envelopeEffect, type Envelope } from "./envelope.ts";

export interface LimiterParams { ceiling: number; release: number; lookahead: number; truePeak: boolean }
interface LimiterState {
  L: number; C: number; d: Float32Array[]; dp: number; hx: Float32Array; tc: Float64Array;
  qv: Float64Array; qi: Float64Array; qh: number; qt: number; bx: Float64Array; bp: number; r: number; t: number;
}

/** One block of limiting; returns the deepest gain in dB (≤ 0). State lives in `st` (start with {}). */
export function limiterDsp(ins: readonly Float32Array[], outs: Float32Array[], n: number, p: LimiterParams, st: Partial<LimiterState>, sr: number, h: Envelope): number {
  const L = Math.max(1, Math.round(Math.min(50, Math.max(0, p.lookahead)) * sr / 1000)), C = outs.length;
  if (st.L !== L || st.C !== C) {
    st.L = L; st.C = C; st.d = []; st.dp = 0; st.hx = new Float32Array(C * 8);
    for (let c = 0; c < C; c++) st.d.push(new Float32Array(L));
    st.qv = new Float64Array(L + 2); st.qi = new Float64Array(L + 2); st.qh = 0; st.qt = 0;
    st.bx = new Float64Array(L).fill(1); st.bp = 0; st.r = 1; st.t = 0;
    // 4× interpolation taps: phase f (1..3) between x[k-4] and x[k-3] from x[k-7..k], Hann-windowed sinc, unity DC
    st.tc = new Float64Array(24);
    for (let f = 1; f < 4; f++) {
      let sum = 0;
      for (let j = 0; j < 8; j++) {
        const u = 3 + f / 4 - j, w = 0.5 * (1 + Math.cos(Math.PI * u / 4.5));
        const v = (u === 0 ? 1 : Math.sin(Math.PI * u) / (Math.PI * u)) * w;
        st.tc[(f - 1) * 8 + j] = v; sum += v;
      }
      for (let j = 0; j < 8; j++) st.tc[(f - 1) * 8 + j] = st.tc[(f - 1) * 8 + j]! / sum;
    }
  }
  const s = st as LimiterState, cap = L + 2, ceil = Math.pow(10, Math.min(0, p.ceiling) / 20), rel = h.envCoef(Math.max(0.001, p.release), sr);
  const hx = s.hx, tc = s.tc, qv = s.qv, qi = s.qi, bx = s.bx;
  let dp = s.dp, qh = s.qh, qt = s.qt, bp = s.bp, r = s.r, t = s.t, min = 1, sum = 0;
  for (let j = 0; j < L; j++) sum += bx[j]!;
  for (let i = 0; i < n; i++) {
    // detector: sample d = k-3 (k: this sample) and, with true peak, the interval before it
    let pk = 0;
    for (let c = 0; c < C; c++) {
      const x = ins[c] ?? ins[0], o = c * 8;
      for (let j = 0; j < 7; j++) hx[o + j] = hx[o + j + 1]!;
      hx[o + 7] = x ? x[i]! : 0;
      let a = Math.abs(hx[o + 4]!);
      if (p.truePeak) {
        for (let f = 0; f < 3; f++) {
          let v = 0;
          for (let j = 0; j < 8; j++) v += hx[o + j]! * tc[f * 8 + j]!;
          v = Math.abs(v); if (v > a) a = v;
        }
      }
      if (a > pk) pk = a;
    }
    const need = pk > ceil ? ceil / pk : 1;
    // sliding minimum over the last L+1 needs (monotonic deque)
    while (qt > qh && qv[(qt - 1) % cap]! >= need) qt--;
    qv[qt % cap] = need; qi[qt % cap] = t; qt++;
    while (qi[qh % cap]! < t - L) qh++;
    const m = qv[qh % cap]!;
    // release (never above m), then a box average over L: reaches each need exactly when its sample comes out
    r = m < r ? m : m + rel * (r - m);
    sum += r - bx[bp]!; bx[bp] = r; bp = bp + 1 === L ? 0 : bp + 1;
    const g = Math.min(1, sum / L);
    if (g < min) min = g;
    for (let c = 0; c < C; c++) {
      const dl = s.d[c]!, y = outs[c]!, v = dl[dp]! * g;
      dl[dp] = hx[c * 8 + 4]!;
      y[i] = v > ceil ? ceil : v < -ceil ? -ceil : v;
    }
    dp = dp + 1 === L ? 0 : dp + 1;
    t++;
  }
  if (qh > 1e9) { const k = qh - (qh % cap); qh -= k; qt -= k; }
  s.dp = dp; s.qh = qh; s.qt = qt; s.bp = bp; s.r = r; s.t = t;
  return 20 * Math.log10(Math.max(1e-6, min));
}

export const limiter = defineAudioEffect<LimiterParams>({
  type: "limiter",
  label: "Limiter",
  group: "dynamics",
  desc: "Brickwall: nothing goes over the ceiling.",
  defaults: { ceiling: -1, release: 0.06, lookahead: 5, truePeak: false },
  params: {
    ceiling: { min: -12, max: 0, step: 0.1, unit: "dBFS" },
    release: { min: 0.001, max: 1, step: 0.001, unit: "s", log: true },
    lookahead: { min: 0.5, max: 20, step: 0.1, unit: "ms" },
    truePeak: { kind: "bool", label: "True peak" },
  },
  tail: (p) => p.lookahead / 1000,
  create: (ctx, p) => envelopeEffect(ctx, "limiter", { limiterDsp }, p),
});
