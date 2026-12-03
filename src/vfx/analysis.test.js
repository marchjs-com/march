// Frame analysis on synthetic frames: stats, scene cuts, black and frozen frames, and the WCAG 2.3.1 flash guard
// (10 Hz black/white → risky, slow fade → not, saturated red flashes → red risky).
import { test } from "node:test";
import assert from "node:assert/strict";
import { frameStats, histogramDistance, sceneDetector, blackFrame, frozenDetector, flashGuard } from "./analysis.ts";

const W = 16, H = 9;
const solid = (r, g, b) => { const a = new Uint8Array(W * H * 4); for (let i = 0; i < W * H; i++) a.set([r, g, b, 255], i * 4); return a; };
const gray = (v) => solid(v, v, v);
/** Left half one colour, right half another. */
const split = (c1, c2) => { const a = new Uint8Array(W * H * 4); for (let i = 0; i < W * H; i++) a.set([...((i % W) < W / 2 ? c1 : c2), 255], i * 4); return a; };
const run = (fn, frames, fps = 60) => { let r; frames.forEach((f, i) => { r = fn(f, i / fps); }); return r; };

test("frameStats: luma, luminance, histogram, mean colour, saturated red", () => {
  const w = frameStats(gray(255));
  assert.ok(Math.abs(w.luma - 1) < 1e-9); assert.ok(Math.abs(w.luminance - 1) < 1e-6);
  assert.equal(w.histogram[31], 1); assert.deepEqual(w.rgb, [1, 1, 1]); assert.equal(w.redRatio, 0);
  const k = frameStats(gray(0));
  assert.equal(k.luma, 0); assert.equal(k.histogram[0], 1);
  const half = frameStats(split([0, 0, 0], [255, 255, 255]));
  assert.ok(Math.abs(half.luma - 0.5) < 1e-6); assert.ok(Math.abs(half.histogram[0] - 0.5) < 1e-6 && Math.abs(half.histogram[31] - 0.5) < 1e-6);
  const red = frameStats(solid(255, 0, 0));
  assert.equal(red.redRatio, 1); assert.ok(Math.abs(red.red - 320) < 1e-3);
  assert.equal(frameStats(solid(200, 120, 120)).redRatio, 0, "pinkish is not saturated red");
  assert.equal(frameStats(gray(128)).histogram.reduce((s, v) => s + v, 0), 1);
  assert.equal(histogramDistance(w.histogram, k.histogram), 1);
});

test("sceneDetector: a cut between two different frames, none within a shot", () => {
  const det = sceneDetector();
  const a = split([20, 40, 90], [200, 180, 150]), a2 = split([21, 40, 90], [198, 178, 150]), b = split([240, 230, 40], [10, 10, 10]);
  assert.deepEqual(det(a, 0), { cut: false, score: 0 });
  const same = det(a2, 1 / 30);
  assert.equal(same.cut, false); assert.ok(same.score < 0.2, `in-shot score ${same.score}`);
  const cut = det(b, 2 / 30);
  assert.equal(cut.cut, true); assert.ok(cut.score >= 0.35, `cut score ${cut.score}`);
  assert.equal(det(a, 3 / 30).cut, false, "no second cut within minGap");
  assert.deepEqual(det(a, 0.5).cut, false, "same picture again");
  assert.deepEqual(det(b, 0.2), { cut: true, score: 1 }, "seeking back counts as a cut");
});

test("blackFrame", () => {
  assert.equal(blackFrame(gray(0)), true);
  assert.equal(blackFrame(gray(12)), true);
  assert.equal(blackFrame(gray(60)), false);
  assert.equal(blackFrame(split([0, 0, 0], [255, 255, 255])), false);
  assert.equal(blackFrame(gray(60), { threshold: 0.3 }), true);
});

test("frozenDetector: true only after the picture stays still for `seconds`", () => {
  const frozen = frozenDetector({ seconds: 1, tolerance: 0.01 });
  const f = split([30, 60, 90], [120, 150, 180]);
  assert.equal(frozen(f, 0), false);
  assert.equal(frozen(f, 0.5), false);
  assert.equal(frozen(f, 1.1), true);
  assert.equal(frozen(gray(200), 1.2), false, "a change resets");
  assert.equal(frozen(gray(201), 1.5), false, "within tolerance but not yet long enough");
  assert.equal(frozen(gray(200), 2.3), true);
});

test("flashGuard: black/white alternating at 10 Hz is risky; safe drops", () => {
  const guard = flashGuard();
  const frames = Array.from({ length: 90 }, (_, i) => (Math.floor(i / 3) % 2 ? gray(255) : gray(0))); // 60 fps, toggles every 50 ms
  const r = run(guard, frames);
  assert.ok(r.flashes >= 9, `flashes ${r.flashes}`);
  assert.equal(r.risky, true); assert.equal(r.red, false);
  assert.ok(r.safe <= 3 / r.flashes + 1e-9, `safe ${r.safe}`);
});

test("flashGuard: 2 flashes per second is within the limit", () => {
  const guard = flashGuard();
  const frames = Array.from({ length: 180 }, (_, i) => (Math.floor(i / 15) % 2 ? gray(255) : gray(0))); // 2 Hz
  const r = run(guard, frames);
  assert.ok(r.flashes <= 3, `flashes ${r.flashes}`); assert.equal(r.risky, false); assert.equal(r.safe, 1);
});

test("flashGuard: a slow fade (black → white → black over 4 s) is not a flash", () => {
  const guard = flashGuard();
  const frames = Array.from({ length: 240 }, (_, i) => { const t = i / 240; return gray(Math.round(255 * (t < 0.5 ? t * 2 : 2 - t * 2))); });
  let worst = 0;
  frames.forEach((f, i) => { const r = guard(f, i / 60); worst = Math.max(worst, r.flashes); assert.equal(r.risky, false); });
  assert.ok(worst <= 1, `worst ${worst}`);
});

test("flashGuard: flicker between two bright levels (darker state above 0.8) does not count", () => {
  const guard = flashGuard();
  const frames = Array.from({ length: 60 }, (_, i) => (i % 4 < 2 ? gray(255) : gray(235))); // luminance 1 ↔ 0.83
  assert.equal(run(guard, frames).flashes, 0);
});

test("flashGuard: saturated red flashes are red-risky even when the luminance swing is small", () => {
  const guard = flashGuard({ minLumaDelta: 0.3 }); // general flashes would need a 0.3 swing; red (lum 0.21) alone triggers
  const frames = Array.from({ length: 60 }, (_, i) => (Math.floor(i / 4) % 2 ? solid(255, 0, 0) : gray(0))); // 7.5 Hz
  const r = run(guard, frames);
  assert.equal(r.flashes, 0);
  assert.ok(r.redFlashes > 3, `red ${r.redFlashes}`);
  assert.equal(r.red, true); assert.equal(r.risky, true); assert.ok(r.safe < 1);
  const off = flashGuard({ minLumaDelta: 0.3, redFlash: false });
  assert.equal(run(off, frames).risky, false);
});

test("flashGuard: a small flashing area is diluted; safe recovers after the flashing stops", () => {
  const guard = flashGuard();
  const frames = Array.from({ length: 60 }, (_, i) => { // 1 of 16 columns flashes
    const a = gray(0).slice(); if (Math.floor(i / 3) % 2) for (let y = 0; y < H; y++) a.set([255, 255, 255, 255], (y * W) * 4); return a;
  });
  assert.equal(run(guard, frames).risky, false);
  const g2 = flashGuard();
  const flashing = Array.from({ length: 60 }, (_, i) => (Math.floor(i / 3) % 2 ? gray(255) : gray(0)));
  run(g2, flashing);
  let r;
  for (let i = 0; i < 180; i++) r = g2(gray(0), 1 + i / 60); // 3 s of black
  assert.equal(r.risky, false); assert.equal(r.safe, 1);
});
