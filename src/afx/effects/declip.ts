// Declip: a clipped run is a stretch of samples stuck at the clip level (auto: the highest level of the recent sound,
// runs of 3+ samples there; or every sample above `threshold` dBFS). Each run is redrawn as a cubic (Hermite) between
// the good samples around it, with their slopes, so the lost peak comes back above the clip level. The `headroom` gain
// after it (a native GainNode) makes room for the restored peaks. Latency: 1024 samples.
import { defineAudioEffect, glide, dbToGain } from "../effect.ts";
import { blockEffect } from "../ar.ts";

export interface DeclipParams { auto: boolean; threshold: number; headroom: number }
interface ClipState { lvl: number; done: number }

/** Redraw the clipped runs of the middle block of `buf` (3·B samples) in place; returns the samples redrawn. */
export function declipDsp(buf: Float32Array, B: number, p: DeclipParams, st: Partial<ClipState>): number {
  const L = buf.length, from = Math.max(2 * B, st.done ?? 0);
  // clip level: the peak of the newest (still raw) block, held with a slow fall
  let pk = 0;
  for (let i = from; i < L; i++) { const v = Math.abs(buf[i]!); if (v > pk) pk = v; }
  st.lvl = Math.max(pk, (st.lvl ?? 0) * 0.995);
  const level = p.auto ? st.lvl : Math.pow(10, Math.min(0, p.threshold) / 20), lim = level * 0.999, minRun = p.auto ? 3 : 2;
  let n = Math.max(B, st.done ?? 0), count = 0;
  st.done = 0;
  if (level < 0.01) return 0;
  while (n < 2 * B) {
    const v = buf[n]!;
    if (Math.abs(v) < lim || n < 3) { n++; continue; }
    const sg = v > 0 ? 1 : -1;
    let e = n + 1;
    while (e < L - 3 && sg * buf[e]! >= lim) e++;
    if (e - n < minRun || e >= L - 3) { n = e; continue; }
    // Hermite between i0 = n − 1 and i1 = e, slopes from second-order one-sided differences
    const i0 = n - 1, i1 = e, y0 = buf[i0]!, y1 = buf[i1]!, T = i1 - i0;
    const m0 = (3 * y0 - 4 * buf[i0 - 1]! + buf[i0 - 2]!) / 2, m1 = (4 * buf[i1 + 1]! - 3 * y1 - buf[i1 + 2]!) / 2;
    for (let j = 1; j < T; j++) {
      const t = j / T, t2 = t * t, t3 = t2 * t;
      const y = (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * T * m0 + (3 * t2 - 2 * t3) * y1 + (t3 - t2) * T * m1;
      const old = buf[i0 + j]!;
      buf[i0 + j] = sg * Math.max(sg * y, sg * old);
    }
    count += e - n;
    // a run reaching into the newest block: that part is done (index in the next call's buffer, shifted by B)
    if (e > 2 * B) st.done = e - B;
    n = e;
  }
  return count;
}

export const declip = defineAudioEffect<DeclipParams>({
  type: "declip",
  label: "Declip",
  group: "repair",
  desc: "Restores the peaks of a clipped (distorted) recording.",
  defaults: { auto: true, threshold: -0.5, headroom: 3 },
  params: {
    auto: { kind: "bool", label: "Find the clip level" },
    threshold: { min: -24, max: 0, step: 0.1, unit: "dBFS", label: "Clip level" },
    headroom: { min: 0, max: 12, step: 0.5, unit: "dB" },
  },
  async create(ctx, p) {
    const w = await blockEffect(ctx, "declip", { declipDsp }, p), g = ctx.createGain();
    w.output.connect(g);
    g.gain.value = dbToGain(-p.headroom);
    return {
      input: w.input, output: g, read: w.read,
      set: (q, r = 0) => { w.set(q, r); glide(g.gain, dbToGain(-q.headroom), ctx, r); },
      dispose: () => { w.dispose(); g.disconnect(); },
    };
  },
});
