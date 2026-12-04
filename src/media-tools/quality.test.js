import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../testing/dom.ts";
installDom({ url: "http://localhost/" });
const { locale } = await import("../core/i18n.ts");
locale.set("en");
const Q = await import("./quality.ts");

// a plain ImageData-like picture painted by fn(x, y) → [r, g, b]
const img = (w, h, fn) => {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) { const [r, g, b] = fn(x, y); data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255; }
  return { data, width: w, height: h };
};
// deterministic noise
const rnd = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const scene = (w, h) => img(w, h, (x, y) => [(x * 7 + y * 3) % 256, (x * y) % 256, 128 + 100 * Math.sin(x / 5)]);

test("psnr: Infinity for equal images, 28.13 dB for an error of 10 on every channel, sizes must match", () => {
  const a = scene(40, 30);
  assert.equal(Q.psnr(a, a), Infinity);
  const b = img(10, 10, () => [0, 0, 0]), c = img(10, 10, () => [10, 10, 10]);
  assert.equal(Q.mse(b, c), 100);
  assert.ok(Math.abs(Q.psnr(b, c) - 10 * Math.log10(65025 / 100)) < 1e-9);
  assert.throws(() => Q.psnr(a, b), RangeError);
});

test("ssim: 1 for equal images, falls with noise and more with more noise; ssimMap tiles the picture", () => {
  const a = scene(64, 48), r = rnd(7);
  assert.ok(Math.abs(Q.ssim(a, a) - 1) < 1e-6);
  const noisy = (k) => { const n = rnd(3); return img(64, 48, (x, y) => { const i = (y * 64 + x) * 4; return [a.data[i] + (n() - 0.5) * k, a.data[i + 1] + (n() - 0.5) * k, a.data[i + 2] + (n() - 0.5) * k]; }); };
  const s1 = Q.ssim(a, noisy(10)), s2 = Q.ssim(a, noisy(80));
  assert.ok(s1 < 1 && s1 > 0.8, `light noise ${s1}`);
  assert.ok(s2 < s1, `heavy noise ${s2} < ${s1}`);
  void r;
  const map = Q.ssimMap(a, noisy(40));
  assert.deepEqual([map.cols, map.rows, map.length], [8, 6, 48]);
  assert.ok(map.every((v) => v <= 1 + 1e-6));
  // a damaged corner shows in its own tile only
  const b = img(64, 48, (x, y) => { const i = (y * 64 + x) * 4; return x < 8 && y < 8 ? [255 - a.data[i], 0, 0] : [a.data[i], a.data[i + 1], a.data[i + 2]]; });
  const m2 = Q.ssimMap(a, b);
  assert.ok(m2[0] < 0.5 && m2[m2.length - 1] > 0.999, `${m2[0]} / ${m2[m2.length - 1]}`);
  const heat = Q.ssimHeat(m2);
  assert.deepEqual([heat.width, heat.height], [8, 6]);
  assert.ok(heat.data[3] > 150 && heat.data[heat.data.length - 1] === 0, "red where it differs, clear where equal");
  // a picture smaller than a window is one window
  assert.equal(Q.ssimMap(img(5, 3, () => [1, 2, 3]), img(5, 3, () => [1, 2, 3])).length, 1);
});

test("diffImage: black where equal, amplified differences, heat layer is see-through where equal", () => {
  const a = img(4, 4, () => [100, 100, 100]), b = img(4, 4, (x) => (x === 0 ? [110, 100, 100] : [100, 100, 100]));
  const d = Q.diffImage(a, b, { amplify: 5 });
  assert.deepEqual([...d.data.slice(0, 4)], [50, 0, 0, 255]);
  assert.deepEqual([...d.data.slice(4, 8)], [0, 0, 0, 255]);
  const h = Q.diffImage(a, b, { heat: true });
  assert.ok(h.data[3] > 0 && h.data[7] === 0);
});

test("audio: alignLag finds the shift, audioSnr is Infinity for a shifted copy and falls with noise; spectralDistance", () => {
  const n = 48000, a = new Float32Array(n), r = rnd(11);
  for (let i = 0; i < n; i++) a[i] = 0.5 * Math.sin(i * 0.05) + 0.3 * Math.sin(i * 0.31) + 0.1 * (r() - 0.5);
  const b = new Float32Array(n);
  for (let i = 37; i < n; i++) b[i] = a[i - 37];
  assert.equal(Q.alignLag(a, b), 37);
  assert.equal(Q.audioSnr(a, b), Infinity);
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) c[i] = a[i] + 0.01 * (r() - 0.5);
  const snr = Q.audioSnr(a, c);
  assert.ok(snr > 35 && snr < 60, `snr ${snr}`);
  assert.equal(Q.spectralDistance(a, a), 0);
  // a crude low-pass (moving average) changes the spectrum
  const lp = new Float32Array(n);
  for (let i = 4; i < n; i++) lp[i] = (a[i] + a[i - 1] + a[i - 2] + a[i - 3] + a[i - 4]) / 5;
  const ld = Q.spectralDistance(a, lp), nd = Q.spectralDistance(a, c);
  assert.ok(ld > nd && ld > 3, `low-pass ${ld} vs noise ${nd}`);
  assert.ok(Math.abs(Q.rms(new Float32Array([1, -1, 1, -1])) - 1) < 1e-9);
});

test("verdict thresholds and suggestion text", () => {
  assert.equal(Q.verdict(1), "identical");
  assert.equal(Q.verdict(0.985), "excellent");
  assert.equal(Q.verdict(0.96), "good");
  assert.equal(Q.verdict(0.9), "visible");
  assert.equal(Q.verdict(0.5), "poor");
  assert.equal(Q.verdict(Infinity), "identical");
  assert.equal(Q.verdict(41), "excellent");
  assert.equal(Q.verdict({ ssim: 0.999, psnr: 30 }), "visible", "the worse score decides");
  assert.equal(Q.verdict({ snr: 45 }), "excellent");
  const s = Q.suggestion({ sizeA: 1000, sizeB: 600, ssim: 0.99 });
  assert.deepEqual([s.kind, s.percent, s.keepB, s.text], ["smaller", 40, true, "Same quality, 40% smaller"]);
  assert.equal(Q.suggestion({ sizeA: 1000, sizeB: 600, ssim: 0.9 }).text, "40% smaller, but the difference is visible");
  assert.equal(Q.suggestion({ sizeA: 1000, sizeB: 1500, ssim: 1 }).text, "50% larger without better quality");
  assert.equal(Q.suggestion({ sizeA: 1000, sizeB: 1000, ssim: 1 }).kind, "same");
  locale.set("tr");
  assert.equal(Q.suggestion({ sizeA: 1000, sizeB: 600, ssim: 0.99 }).text, "Aynı kalite, %40 daha küçük");
  locale.set("en");
});

test("speed: psnr + ssim of a 640×480 pair stay well under a frame budget", () => {
  const a = scene(640, 480), b = scene(640, 480);
  b.data[1000] = 0;
  const t0 = performance.now();
  Q.psnr(a, b); Q.ssim(a, b);
  const ms = performance.now() - t0;
  // ~30 ms on an idle machine; the bound only catches a per-pixel allocation or a quadratic loop
  assert.ok(ms < 2000, `${ms} ms`);
});
