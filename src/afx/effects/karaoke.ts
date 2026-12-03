// Karaoke: vocal reduction by centre cancellation. The mid (L+R)/2 holds what is panned to the centre — usually the
// lead voice — so the mid is removed between `low` and `high` (4th-order Linkwitz-Riley cuts), keeping the centred bass
// and the cymbals' air; the side (L−R)/2 stays. Native nodes; `vocalReduce` is the same graph on arrays (tests).
import { defineAudioEffect, glide } from "../effect.ts";
import { channels, release } from "../lfo.ts";
import { biquad } from "./tone-kit.ts";
import { clamp } from "../../core/util.ts";

export interface KaraokeParams { amount: number; low: number; high: number }

/** RBJ Butterworth low / high-pass coefficients [b0, b1, b2, a1, a2]. */
function butter(type: "lowpass" | "highpass", f: number, sr: number): number[] {
  const w = (2 * Math.PI * Math.min(f, sr * 0.49)) / sr, cw = Math.cos(w), al = Math.sin(w) / (2 * Math.SQRT1_2), a0 = 1 + al;
  const b1 = type === "lowpass" ? 1 - cw : -(1 + cw);
  return [Math.abs(b1) / 2 / a0, b1 / a0, Math.abs(b1) / 2 / a0, (-2 * cw) / a0, (1 - al) / a0];
}
function run(x: Float32Array, k: number[], times: number): Float32Array {
  let y = x;
  for (let t = 0; t < times; t++) {
    const o = new Float32Array(y.length), [b0, b1, b2, a1, a2] = k as [number, number, number, number, number];
    let z1 = 0, z2 = 0;
    for (let i = 0; i < y.length; i++) { const v = y[i]!, r = b0 * v + z1; z1 = b1 * v - a1 * r + z2; z2 = b2 * v - a2 * r; o[i] = r; }
    y = o;
  }
  return y;
}

/** Vocal reduction on arrays, the same graph as the effect. Pure. @tr Diziler üzerinde vokal azaltma. */
export function vocalReduce(left: Float32Array, right: Float32Array, sampleRate: number, p: KaraokeParams): [Float32Array, Float32Array] {
  const n = left.length, mid = new Float32Array(n), side = new Float32Array(n), a = clamp(p.amount, 0, 1);
  for (let i = 0; i < n; i++) { mid[i] = (left[i]! + right[i]!) / 2; side[i] = (left[i]! - right[i]!) / 2; }
  const lo = run(mid, butter("lowpass", p.low, sampleRate), 2), hi = run(mid, butter("highpass", p.high, sampleRate), 2);
  const L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; i++) { const m = mid[i]! * (1 - a) + (lo[i]! + hi[i]!) * a; L[i] = m + side[i]!; R[i] = m - side[i]!; }
  return [L, R];
}

export const karaoke = defineAudioEffect<KaraokeParams>({
  type: "karaoke",
  label: "Karaoke",
  group: "voice",
  desc: "Takes the lead vocal out of a stereo song; bass and highs stay.",
  defaults: { amount: 1, low: 150, high: 7000 },
  params: {
    amount: { min: 0, max: 1, step: 0.01 },
    low: { min: 60, max: 400, step: 1, unit: "Hz", log: true, label: "Keep below" },
    high: { min: 2000, max: 14000, step: 10, unit: "Hz", log: true, label: "Keep above" },
  },
  identity: (p) => p.amount <= 0,
  create(ctx, p) {
    const input = channels(ctx, 2), split = ctx.createChannelSplitter(2), merge = ctx.createChannelMerger(2), out = ctx.createGain();
    const mid = ctx.createGain(), sideL = ctx.createGain(), sideR = ctx.createGain(), side = ctx.createGain(), inv = ctx.createGain();
    const keep = ctx.createGain(), lg = ctx.createGain(), hg = ctx.createGain(), mo = ctx.createGain();
    const lps = [biquad(ctx, "lowpass", p.low, -3.01), biquad(ctx, "lowpass", p.low, -3.01)] as const;
    const hps = [biquad(ctx, "highpass", p.high, -3.01), biquad(ctx, "highpass", p.high, -3.01)] as const;
    mid.gain.value = 0.5; sideL.gain.value = 0.5; sideR.gain.value = -0.5; inv.gain.value = -1;
    input.connect(split);
    split.connect(mid, 0); split.connect(mid, 1); split.connect(sideL, 0); split.connect(sideR, 1);
    sideL.connect(side); sideR.connect(side);
    mid.connect(keep); keep.connect(mo);
    mid.connect(lps[0]); lps[0].connect(lps[1]); lps[1].connect(lg); lg.connect(mo);
    mid.connect(hps[0]); hps[0].connect(hps[1]); hps[1].connect(hg); hg.connect(mo);
    mo.connect(merge, 0, 0); mo.connect(merge, 0, 1);
    side.connect(merge, 0, 0); side.connect(inv); inv.connect(merge, 0, 1);
    merge.connect(out);
    const set = (q: typeof p, r = 0): void => {
      const a = clamp(q.amount, 0, 1);
      glide(keep.gain, 1 - a, ctx, r); glide(lg.gain, a, ctx, r); glide(hg.gain, a, ctx, r);
      for (const f of lps) glide(f.frequency, q.low, ctx, r);
      for (const f of hps) glide(f.frequency, Math.max(q.high, q.low * 2), ctx, r);
    };
    set(p);
    return { input, output: out, set, dispose: () => release(input, split, merge, out, mid, sideL, sideR, side, inv, keep, lg, hg, mo, ...lps, ...hps) };
  },
});
