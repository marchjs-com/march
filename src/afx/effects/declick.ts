// Declick: a click is what a linear-prediction (AR) model of the surrounding sound cannot predict. Each 512-sample
// block is fitted with an AR(24) model (over the block and its neighbours); a click begins where the forward prediction
// error stands out (more than k × the robust spread of the errors, k from `sensitivity`) and ends where the backward
// one does; runs up to `width` ms are replaced by the AR prediction from both sides, crossfaded. Longer runs are
// transients, left alone. `smooth` softens the repaired spots a little more (decrackle uses it). Latency: 1024 samples.
import { defineAudioEffect } from "../effect.ts";
import { blockEffect, type ArTools } from "../ar.ts";

export interface DeclickParams { sensitivity: number; width: number; smooth: number }
interface ClickState { a: Float64Array; r: Float64Array; t: Float64Array; f: Float64Array; b: Float64Array; ef: Float32Array; eb: Float32Array; m: Float32Array; done: number }

/** Repair the clicks of the middle block of `buf` (3·B samples) in place; returns the samples repaired. */
export function clickRepairDsp(buf: Float32Array, B: number, p: DeclickParams, st: Partial<ClickState>, sr: number, h: ArTools): number {
  const L = buf.length, P = 24, pad = 2, maxW = Math.max(1, Math.round(Math.max(0.02, p.width) * sr / 1000)) + 2 * pad;
  if (!st.ef || st.ef.length !== L) {
    st.a = new Float64Array(P + 1); st.r = new Float64Array(P + 1); st.t = new Float64Array(P + 1);
    st.f = new Float64Array(L); st.b = new Float64Array(L); st.ef = new Float32Array(L); st.eb = new Float32Array(L); st.m = new Float32Array(L); st.done = 0;
  }
  const s = st as ClickState, a = s.a, ef = s.ef, eb = s.eb;
  if (!(h.arFit(buf, 0, L, P, a, s.r, s.t) > 0)) { s.done = 0; return 0; }
  for (let n = 0; n < L; n++) {
    let pf = 0, pb = 0;
    if (n >= P) { for (let k = 1; k <= P; k++) pf += a[k]! * buf[n - k]!; ef[n] = Math.abs(buf[n]! - pf); } else ef[n] = 0;
    if (n < L - P) { for (let k = 1; k <= P; k++) pb += a[k]! * buf[n + k]!; eb[n] = Math.abs(buf[n]! - pb); } else eb[n] = 0;
  }
  // robust spread: median absolute forward error
  const m = s.m.subarray(0, L - P);
  m.set(ef.subarray(P));
  m.sort();
  const sens = Math.min(1, Math.max(0, p.sensitivity)), thr = Math.max(1e-6, (3 + 17 * (1 - sens)) * 1.4826 * m[m.length >> 1]!);
  // A click starts where the forward error (predicted from the clean sound before it) jumps, and ends where the
  // backward error (predicted from the clean sound after it) jumps: its later samples can follow its own slope, so
  // neither error alone stands out across the whole click. An onset with no matching end is a transient: left alone.
  const span = maxW - 2 * pad;
  let count = 0, n = Math.max(B, s.done);
  s.done = 0;
  while (n < 2 * B) {
    if (!(ef[n]! > thr)) { n++; continue; }
    // the end: the first cluster of backward-error spikes after the onset (gaps up to 2·pad)
    let last = -1;
    for (let j = n, je = Math.min(L - P, n + span); j < je; j++) {
      if (eb[j]! > thr) last = j;
      else if (last >= 0 && j - last > 2 * pad) break;
    }
    if (last < 0) { n++; continue; }
    const st0 = n - pad, en = last + 1 + pad;
    n = en;
    if (en - st0 > maxW || st0 < P || en > L - P) continue;
    h.arInterp(buf, st0, en, P, a, s.f, s.b);
    if (p.smooth > 0) {
      // a 3-tap low-pass over the repaired spot and its edges, blended in by `smooth`
      const x0 = Math.max(1, st0 - 3), x1 = Math.min(L - 1, en + 3), w = Math.min(1, p.smooth), f = s.f;
      for (let i = x0; i < x1; i++) f[i - x0] = 0.25 * buf[i - 1]! + 0.5 * buf[i]! + 0.25 * buf[i + 1]!;
      for (let i = x0; i < x1; i++) buf[i] = (1 - w) * buf[i]! + w * f[i - x0]!;
    }
    // the forward errors just after the spot were predicted from the click: predict them again from the repair
    for (let i = en, ie = Math.min(L, en + P); i < ie; i++) {
      let pf = 0;
      for (let k = 1; k <= P; k++) pf += a[k]! * buf[i - k]!;
      ef[i] = Math.abs(buf[i]! - pf);
    }
    count += en - st0;
    if (en > 2 * B) s.done = en - B;
  }
  return count;
}

export const declick = defineAudioEffect<DeclickParams>({
  type: "declick",
  label: "Declick",
  group: "repair",
  desc: "Removes clicks and pops (vinyl, digital glitches, mouth clicks).",
  defaults: { sensitivity: 0.6, width: 2, smooth: 0 },
  params: {
    sensitivity: { min: 0, max: 1, step: 0.01 },
    width: { min: 0.1, max: 5, step: 0.1, unit: "ms", label: "Longest click" },
    smooth: { min: 0, max: 1, step: 0.01, label: "Smoothing" },
  },
  identity: (p) => p.sensitivity <= 0 && p.smooth <= 0,
  create: (ctx, p) => blockEffect(ctx, "declick", { clickRepairDsp }, p),
});
