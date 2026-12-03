// Stereo phase: the correlation meter (+1 mono, 0 unrelated / very wide, −1 out of phase: cancels in mono) and the
// goniometer's points (mid up, side across: mono draws a vertical line, out-of-phase a horizontal one). Pure.
//   correlation(l, r) → 0.93;   const n = goniometer(l, r, pts); draw pts[2i], pts[2i+1] for i < n
import { clamp } from "../../core/util.ts";

/** Phase correlation of two channels, −1…+1 (0 when either is silent). @tr İki kanalın faz korelasyonu. */
export function correlation(l: ArrayLike<number>, r: ArrayLike<number>): number {
  const n = Math.min(l.length, r.length);
  let lr = 0, ll = 0, rr = 0;
  for (let i = 0; i < n; i++) { const a = l[i]!, b = r[i]!; lr += a * b; ll += a * a; rr += b * b; }
  const d = Math.sqrt(ll * rr);
  return d > 1e-20 ? clamp(lr / d, -1, 1) : 0;
}

/**
 * Goniometer points into `out` as x, y pairs: x = side (L − R)/√2, y = mid (L + R)/√2, so full scale stays within
 * ±1. Every `step`-th sample, as many as fit; returns the number of points. @tr Goniometre noktaları.
 */
export function goniometer(l: ArrayLike<number>, r: ArrayLike<number>, out: Float32Array, step = 1): number {
  const n = Math.min(l.length, r.length), s = Math.max(1, Math.floor(step)), max = out.length >> 1;
  let k = 0;
  for (let i = 0; i < n && k < max; i += s, k++) {
    const a = l[i]!, b = r[i]!;
    out[2 * k] = (a - b) * Math.SQRT1_2;
    out[2 * k + 1] = (a + b) * Math.SQRT1_2;
  }
  return k;
}

/** A smoothed correlation meter fed block by block (time constant in seconds). @tr Blok blok beslenen korelasyon ölçer. */
export function correlationMeter(sampleRate: number, time = 0.3): { push(l: Float32Array, r: Float32Array): number; value(): number } {
  const a = Math.exp(-1 / (Math.max(0.001, time) * sampleRate));
  let lr = 0, ll = 0, rr = 0;
  const value = (): number => { const d = Math.sqrt(ll * rr); return d > 1e-20 ? clamp(lr / d, -1, 1) : 0; };
  return {
    push(l, r) {
      for (let i = 0; i < l.length; i++) {
        const x = l[i]!, y = r[i] ?? 0;
        lr = a * lr + (1 - a) * x * y; ll = a * ll + (1 - a) * x * x; rr = a * rr + (1 - a) * y * y;
      }
      return value();
    },
    value,
  };
}
