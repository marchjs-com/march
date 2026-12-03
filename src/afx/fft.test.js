// FFT and STFT runner: exact round trips, known spectra, overlap-add reconstruction.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fft } from "./fft.ts";
import { stftRun, stftSize } from "./spectral.ts";

const rand = (n, seed = 3) => { let s = seed; return Float64Array.from({ length: n }, () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32 * 2 - 1; }); };

test("fft: round trip exact to 1e-5 (Float64 and Float32), every size 2…4096", () => {
  for (let n = 2; n <= 4096; n *= 2) {
    const re = rand(n, n), im = rand(n, n + 1), r0 = re.slice(), i0 = im.slice();
    fft(re, im); fft(re, im, true);
    let err = 0;
    for (let i = 0; i < n; i++) err = Math.max(err, Math.abs(re[i] - r0[i]), Math.abs(im[i] - i0[i]));
    assert.ok(err < 1e-5, `n=${n} err ${err}`);
  }
  const f = Float32Array.from(rand(1024)), g = new Float32Array(1024), f0 = f.slice();
  fft(f, g); fft(f, g, true);
  let err = 0;
  for (let i = 0; i < 1024; i++) err = Math.max(err, Math.abs(f[i] - f0[i]), Math.abs(g[i]));
  assert.ok(err < 1e-5, `float32 err ${err}`);
});

test("fft: matches the direct DFT; a cosine lands in its two bins; Parseval", () => {
  const n = 64, x = rand(n), re = x.slice(), im = new Float64Array(n);
  fft(re, im);
  for (const k of [0, 1, 5, 31, 32, 63]) {
    let sr = 0, si = 0;
    for (let i = 0; i < n; i++) { sr += x[i] * Math.cos(2 * Math.PI * k * i / n); si -= x[i] * Math.sin(2 * Math.PI * k * i / n); }
    assert.ok(Math.abs(sr - re[k]) < 1e-9 && Math.abs(si - im[k]) < 1e-9, `bin ${k}`);
  }
  let e1 = 0, e2 = 0;
  for (let i = 0; i < n; i++) { e1 += x[i] * x[i]; e2 += (re[i] * re[i] + im[i] * im[i]) / n; }
  assert.ok(Math.abs(e1 - e2) < 1e-9);
  const c = Float64Array.from({ length: 256 }, (_, i) => Math.cos(2 * Math.PI * 10 * i / 256)), ci = new Float64Array(256);
  fft(c, ci);
  assert.ok(Math.abs(c[10] - 128) < 1e-9 && Math.abs(c[246] - 128) < 1e-9);
  assert.ok(Math.abs(c[11]) < 1e-9 && Math.abs(ci[10]) < 1e-9);
});

test("stftRun: with an untouched spectrum the output is the input delayed by N (to 1e-5)", () => {
  const N = 1024, len = 12000, x = Float32Array.from(rand(len, 9), (v) => v * 0.5), y = Float32Array.from(rand(len, 10), (v) => v * 0.25);
  const o0 = new Float32Array(len), o1 = new Float32Array(len), st = {};
  let frames = 0;
  for (let s = 0; s < len; s += 128) {
    const e = Math.min(len, s + 128);
    stftRun([x.subarray(s, e), y.subarray(s, e)], [o0.subarray(s, e), o1.subarray(s, e)], e - s, st, N, fft, () => { frames++; });
  }
  let err = 0;
  for (let i = N * 2; i < len; i++) err = Math.max(err, Math.abs(o0[i] - x[i - N]), Math.abs(o1[i] - y[i - N]));
  assert.ok(err < 1e-5, `reconstruction error ${err}`);
  assert.equal(frames, Math.floor(len / (N / 4)));
  assert.equal(stftSize(48000), 2048); assert.equal(stftSize(44100), 2048); assert.equal(stftSize(96000), 4096); assert.equal(stftSize(22050), 1024);
});
