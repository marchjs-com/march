// Key detection: a chroma vector (spectral peaks 80 Hz–5 kHz, interpolated frequency, magnitude folded onto the 12
// pitch classes) correlated with the 24 rotated Krumhansl–Kessler key profiles; the best correlation wins. Confidence
// grows with the correlation and with its margin over the runner-up (often the relative major / minor). Pure.
//   detectKey(mono, 44100) → { key: "A", mode: "minor", confidence: 0.7, chroma }
import { makeWindow, pow2, powerSpectrum } from "./spectrogram.ts";

/** Pitch-class names (C = 0). @tr Perde sınıfı adları. */
export const KEY_NAMES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"] as const;
/** Krumhansl–Kessler probe-tone profiles (tonic first). @tr Krumhansl–Kessler profilleri. */
export const KEY_PROFILES = {
  major: [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88],
  minor: [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17],
} as const;

/** Detected key. @tr Algılanan ton. */
export interface KeyResult {
  key: (typeof KEY_NAMES)[number];
  mode: "major" | "minor";
  /** 0–1. */
  confidence: number;
  /** Normalised chroma (C first, max 1). */
  chroma: Float32Array;
}

/** Chroma of a mono signal (C first, normalised to max 1). @tr Bir sinyalin kroma vektörü. */
export function chroma(mono: Float32Array, sampleRate: number): Float32Array {
  const N = pow2(sampleRate * 0.17), hop = N / 2, win = makeWindow("hann", N);
  const re = new Float64Array(N), im = new Float64Array(N), pw = new Float64Array(N / 2 + 1), c = new Float64Array(12);
  const k0 = Math.max(2, Math.floor(80 * N / sampleRate)), k1 = Math.min(N / 2 - 2, Math.ceil(5000 * N / sampleRate));
  for (let at = 0; at + N <= Math.max(N, mono.length); at += hop) {
    powerSpectrum(mono, at, win, re, im, pw);
    let peak = 0;
    for (let k = k0; k <= k1; k++) if (pw[k]! > peak) peak = pw[k]!;
    if (peak <= 1e-12) continue;
    for (let k = k0; k <= k1; k++) {
      const p = pw[k]!;
      // local maxima within 50 dB of the frame's strongest: partials, not window leakage
      if (p < peak * 1e-5 || p <= pw[k - 1]! || p < pw[k + 1]!) continue;
      const a = Math.log(pw[k - 1]! + 1e-30), b = Math.log(p + 1e-30), d = Math.log(pw[k + 1]! + 1e-30), den = a - 2 * b + d;
      const f = (k + (den < 0 ? 0.5 * (a - d) / den : 0)) * sampleRate / N;
      const midi = 69 + 12 * Math.log2(f / 440), pc = ((Math.round(midi) % 12) + 12) % 12;
      c[pc] = c[pc]! + Math.sqrt(p);
    }
  }
  let max = 0;
  for (let i = 0; i < 12; i++) max = Math.max(max, c[i]!);
  const out = new Float32Array(12);
  if (max > 0) for (let i = 0; i < 12; i++) out[i] = c[i]! / max;
  return out;
}

const pearson = (x: ArrayLike<number>, y: ArrayLike<number>, shift: number): number => {
  let mx = 0, my = 0;
  for (let i = 0; i < 12; i++) { mx += x[i]!; my += y[i]!; }
  mx /= 12; my /= 12;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < 12; i++) {
    const a = x[(i + shift) % 12]! - mx, b = y[i]! - my;
    sxy += a * b; sxx += a * a; syy += b * b;
  }
  return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : 0;
};

/** Key and mode of a mono signal. @tr Bir sinyalin tonu ve kipi. */
export function detectKey(mono: Float32Array, sampleRate: number): KeyResult {
  const ch = chroma(mono, sampleRate);
  let best = -2, second = -2, key = 0, mode: "major" | "minor" = "major";
  for (const m of ["major", "minor"] as const) {
    for (let t = 0; t < 12; t++) {
      const r = pearson(ch, KEY_PROFILES[m], t);
      if (r > best) { second = best; best = r; key = t; mode = m; } else if (r > second) second = r;
    }
  }
  const confidence = Math.max(0, Math.min(1, best * Math.min(1, (best - second) / 0.1)));
  return { key: KEY_NAMES[key]!, mode, confidence, chroma: ch };
}
