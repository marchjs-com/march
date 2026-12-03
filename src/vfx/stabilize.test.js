// Stabilization: the pure motion estimate recovers known shifts (integer and fractional) and a small turn from
// synthetic frames; the stabilizer cancels shake while following a slow pan, crops with zoom ≥ 1, resets, and the
// estimate's source text runs on its own (as it does in the Worker).
import { test } from "node:test";
import assert from "node:assert/strict";
import { estimateMotion, stabilizer, toLuma } from "./stabilize.ts";

const W = 96, H = 54;
// a smooth, textured scene sampled at any (sub-pixel) position
const scene = (x, y) =>
  128 + 40 * Math.sin(x * 0.31 + 0.7) * Math.cos(y * 0.23) + 30 * Math.sin((x + 2 * y) * 0.17) + 25 * Math.cos(x * 0.09 - y * 0.41) + 15 * Math.sin(x * 0.53 + y * 0.37);
// the scene moved by (dx, dy) and turned by `ang` radians (clockwise, y down) about the centre
const frame = (dx = 0, dy = 0, ang = 0) => {
  const out = new Float32Array(W * H), cx = (W - 1) / 2, cy = (H - 1) / 2, c = Math.cos(ang), s = Math.sin(ang);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    // inverse map: where this pixel came from
    const X = x - dx - cx, Y = y - dy - cy;
    out[y * W + x] = scene(c * X + s * Y + cx, -s * X + c * Y + cy);
  }
  return out;
};

test("estimateMotion recovers known shifts within a pixel", () => {
  const a = frame();
  for (const [dx, dy] of [[3, -2], [-5, 4], [0, 0], [6.5, 1.5], [-2.25, -3.75], [7, -6]]) {
    const m = estimateMotion(a, frame(dx, dy), W, H);
    assert.ok(Math.abs(m.dx - dx) < 1 && Math.abs(m.dy - dy) < 1, `(${dx}, ${dy}) → (${m.dx.toFixed(2)}, ${m.dy.toFixed(2)})`);
    assert.ok(Math.abs(m.angle) < 0.02 && Math.abs(m.scale - 1) < 0.02, `no turn/zoom for a pure shift: ${m.angle}, ${m.scale}`);
  }
});

test("estimateMotion: sub-pixel accuracy on small shifts, and a small turn", () => {
  const a = frame();
  const m = estimateMotion(a, frame(1.5, -0.5), W, H);
  assert.ok(Math.abs(m.dx - 1.5) < 0.35 && Math.abs(m.dy + 0.5) < 0.35, `${m.dx} ${m.dy}`);
  const r = estimateMotion(a, frame(2, 1, 0.03), W, H);
  assert.ok(Math.abs(r.angle - 0.03) < 0.015, `angle ${r.angle}`);
  assert.ok(Math.abs(r.dx - 2) < 1 && Math.abs(r.dy - 1) < 1, `${r.dx} ${r.dy}`);
});

test("estimateMotion: a flat frame or a too-small frame gives no motion", () => {
  const flat = new Float32Array(W * H).fill(100);
  const m = estimateMotion(flat, flat, W, H);
  assert.deepEqual([m.dx, m.dy, m.angle, m.scale], [0, 0, 0, 1]);
  assert.equal(estimateMotion(new Float32Array(100), new Float32Array(100), 10, 10).dx, 0);
});

test("the estimate's source runs on its own (the Worker gets it as text)", () => {
  const fn = new Function(`return (${String(estimateMotion)});`)();
  const m = fn(frame(), frame(4, -3), W, H, 8);
  assert.ok(Math.abs(m.dx - 4) < 1 && Math.abs(m.dy + 3) < 1);
});

test("toLuma reads RGBA or passes luma through", () => {
  const rgba = new Uint8Array([255, 255, 255, 255, 0, 0, 0, 255]);
  const l = toLuma(rgba, 2, 1);
  assert.ok(Math.abs(l[0] - 255) < 0.01 && l[1] === 0);
  assert.deepEqual([...toLuma(new Uint8Array([7, 9]), 2, 1)], [7, 9]);
});

test("stabilizer cancels shake, follows a slow pan, crops with zoom", () => {
  const st = stabilizer({ worker: false, smoothing: 0.9 });
  assert.equal(st.threaded, false);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;
  let rawJitter = 0, outJitter = 0, prevRaw = 0, prevOut = 0;
  const N = 90;
  for (let i = 0; i < N; i++) {
    const pan = i * 0.05; // slow, intended
    const shake = rnd() * 4; // ±2 px of shake
    const x = pan + shake;
    const c = st.push(frame(x, 0), W, H, i / 30);
    const shown = x + c.dx * W; // where the content ends up after the correction
    if (i > 10) { rawJitter += Math.abs(x - prevRaw - 0.05); outJitter += Math.abs(shown - prevOut - 0.05); }
    prevRaw = x; prevOut = shown;
    assert.ok(c.zoom >= 1 && c.zoom <= 1.25, `zoom ${c.zoom}`);
    assert.ok(Math.abs(c.dx) <= 0.1 + 1e-9 && Math.abs(c.dy) <= 0.1 + 1e-9);
  }
  assert.ok(outJitter < rawJitter * 0.5, `frame-to-frame jitter ${rawJitter.toFixed(1)} → ${outJitter.toFixed(1)}`);
  assert.ok(st.correction.zoom > 1, "moving edges cropped");
  st.reset();
  assert.deepEqual(st.correction, { dx: 0, dy: 0, angle: 0, zoom: 1 });
  st.dispose();
  assert.deepEqual(st.push(frame(), W, H, 0), { dx: 0, dy: 0, angle: 0, zoom: 1 });
});

test("stabilizer: onCorrection fires, crop can be turned off, a size change resets", () => {
  const seen = [];
  const st = stabilizer({ worker: false, crop: false, onCorrection: (c) => seen.push(c) });
  st.push(frame(), W, H, 0);
  st.push(frame(3, 0), W, H, 1 / 30);
  assert.equal(seen.length, 1);
  assert.ok(seen[0].dx < 0, "a sudden jump right is pushed back left");
  assert.ok(Math.abs(seen[0].zoom - 1) < 0.01, "no crop zoom, only the (tiny) scale correction");
  st.push(new Float32Array(48 * 27), 48, 27, 2 / 30);
  assert.deepEqual(st.correction, { dx: 0, dy: 0, angle: 0, zoom: 1 });
  st.dispose();
});
