import { test } from "node:test";
import assert from "node:assert/strict";
const D = await import("../index.ts");
const T = await import("./index.ts");
const { ImageDocument, TiledRaster, Mask, select } = D;
const { headlessContext, sample, allTools } = await import("../tools/tool.ts");

const near = (a, b, eps = 1e-3, msg = "") => assert.ok(Math.abs(a - b) <= eps, `${msg} ${a} ≉ ${b}`);

/** A textured raster: smooth color waves plus a few hard features. */
function texture(w, h, ox = 0, oy = 0, seed = 1) {
  const r = new TiledRaster(8), px = new Float32Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    px[i] = 0.5 + 0.4 * Math.sin((x * 0.21 + seed) + Math.cos(y * 0.13));
    px[i + 1] = 0.5 + 0.4 * Math.cos(y * 0.17 - x * 0.05 * seed);
    px[i + 2] = ((x * 7 + y * 13 + seed * 31) % 17) / 17;
    px[i + 3] = 1;
  }
  r.write(ox, oy, w, h, px);
  return r;
}
function maxDiff(a, b, rect) {
  const pa = a.read(rect.x, rect.y, rect.w, rect.h), pb = b.read(rect.x, rect.y, rect.w, rect.h);
  let m = 0;
  for (let i = 0; i < pa.length; i++) m = Math.max(m, Math.abs(pa[i] - pb[i]));
  return m;
}
const dot = (doc, x, y) => { const m = new Mask(doc.width, doc.height); m.data[y * doc.width + x] = 255; return m; };
const where = (m) => { const out = []; for (let i = 0; i < m.data.length; i++) if (m.data[i] > 127) out.push([i % m.width, Math.floor(i / m.width)]); return out; };
const opaqueAt = (r, x, y) => r.get(x, y)[3] > 0.5;

test("identity transform is lossless with every interpolation (sampling path, not the copy shortcut)", () => {
  const src = texture(70, 50, 5, 3);
  for (const method of ["nearest", "bilinear", "bicubic", "bicubic-sharper", "bicubic-smoother", "lanczos"]) {
    const out = T.transformRaster(src, T.identity(), { method, clip: { x: 0, y: 0, w: 300, h: 300 } });
    const d = maxDiff(src, out, { x: 0, y: 0, w: 90, h: 70 });
    // Mitchell (smoother) is not interpolating: it may soften by a hair
    assert.ok(method === "bicubic-smoother" ? d < 0.2 : d === 0, `${method}: ${d}`);
  }
  // a whole-pixel move is an exact, instant copy
  const moved = T.transformRaster(src, T.translate(3, -2));
  assert.deepEqual(moved.get(8, 1), src.get(5, 3));
});

test("90° rotation is exact; four turns give the original back", () => {
  const src = texture(40, 30);
  let r = src;
  for (let i = 0; i < 4; i++) r = T.transformRaster(r, T.chain(T.translate(20, 20), T.rotate(Math.PI / 2), T.translate(-20, -20)), { method: "bicubic" });
  assert.equal(maxDiff(src, r, { x: 0, y: 0, w: 40, h: 30 }), 0);
  const one = T.transformRaster(src, T.chain(T.translate(20, 20), T.rotate(Math.PI / 2), T.translate(-20, -20)), { method: "lanczos" });
  // (x, y) → (20 − (y − 20), x) = (40 − y, x): pixel (x, y) lands at (39 − y, x)
  assert.deepEqual(one.get(39 - 7, 11), src.get(11, 7));
});

test("scale 2× then 0.5× (bilinear) stays within tolerance", () => {
  const src = new TiledRaster(16), w = 64, h = 48, px = new Float32Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; px[i] = 0.5 + 0.3 * Math.sin(x / 6); px[i + 1] = 0.5 + 0.3 * Math.cos(y / 5); px[i + 2] = (x + y) / (w + h); px[i + 3] = 1; }
  src.write(0, 0, w, h, px);
  const up = T.transformRaster(src, T.scale(2), { method: "bilinear" });
  const back = T.transformRaster(up, T.scale(0.5), { method: "bilinear" });
  assert.ok(maxDiff(src, back, { x: 2, y: 2, w: w - 4, h: h - 4 }) < 0.02);
});

test("perspective: the four corners map to the target quad, pixels follow", () => {
  const box = { x: 10, y: 10, w: 40, h: 30 };
  const quad = [[5, 8], [70, 2], [60, 55], [12, 44]];
  const H = T.quadToQuad(T.mapRect(T.identity(), box), quad);
  T.mapRect(H, box).forEach((p, i) => { near(p[0], quad[i][0], 1e-6); near(p[1], quad[i][1], 1e-6); });
  // a small opaque square at the box center lands at H(center)
  const r = new TiledRaster(8);
  r.fill({ x: 28, y: 23, w: 4, h: 4 }, [1, 0, 0, 1]);
  const out = T.transformRaster(r, H, { method: "bilinear" });
  const [cx, cy] = T.apply(H, 30, 25), b = out.bounds();
  assert.ok(b && Math.abs(b.x + b.w / 2 - cx) < 2 && Math.abs(b.y + b.h / 2 - cy) < 2, JSON.stringify({ b, cx, cy }));
  // fit from many points recovers the same homography
  const src = [], dst = [];
  for (let i = 0; i < 10; i++) { const p = [10 + i * 4, 10 + ((i * 7) % 30)]; src.push(p); dst.push(T.apply(H, p[0], p[1])); }
  const F = T.fitHomography(src, dst);
  for (const p of src) { const a = T.apply(F, p[0], p[1]), b2 = T.apply(H, p[0], p[1]); near(a[0], b2[0], 1e-4); near(a[1], b2[1], 1e-4); }
});

test("numeric fields: decompose / compose round trip", () => {
  const n = { x: 33, y: -12, w: 150, h: 80, angle: 30, skew: 10 };
  const m = T.compose(n, 5, 7), back = T.decompose(m, 5, 7);
  for (const k of Object.keys(n)) near(back[k], n[k], 1e-9, k);
});

test("warp presets are the identity at bend 0; the Bezier mesh splits exactly", () => {
  for (const { value } of T.WARP_STYLES) {
    const f = T.warpPreset(value, 0, 0, 0);
    for (const [x, y] of [[-1, -1], [0.3, -0.7], [0, 0], [1, 0.5]]) { const [a, b] = f(x, y); near(a, x, 1e-12, value); near(b, y, 1e-12, value); }
  }
  const src = texture(48, 40, 8, 8), rect = { x: 8, y: 8, w: 48, h: 40 };
  const out = T.renderWarp(src, rect, T.presetMap(rect, "arc", 0));
  assert.ok(maxDiff(src, out, rect) <= 1 / 255);
  const s = T.setWarpPreset(T.warpState(rect), "flag", 60, 20, -10);
  const m1 = T.meshMapper(s.mesh), m2 = T.meshMapper(T.splitMesh(s.mesh, 4, 4));
  for (const [x, y] of [[10, 10], [30, 25], [55, 47]]) { const a = m1(x, y), b = m2(x, y); near(a[0], b[0], 1e-6); near(a[1], b[1], 1e-6); }
  // a positive arc keeps the middle and bends the ends down and out
  const arc = T.presetMap(rect, "arc", 50);
  near(arc(32, 8)[1], 8, 1e-9);
  assert.ok(arc(8, 8)[1] > 8 && arc(8, 8)[0] < 8);
});

test("puppet warp: pins not moved leave the pixels unchanged; a moved pin moves its area", () => {
  const r = new TiledRaster(8);
  r.write(20, 20, 60, 40, texture(60, 40).read(0, 0, 60, 40));
  const pw = T.PuppetWarp.create(r, { density: "normal" });
  pw.addPin(25, 25); pw.addPin(75, 55); pw.addPin(50, 40);
  const out = pw.render();
  assert.ok(maxDiff(r, out, { x: 15, y: 15, w: 70, h: 50 }) <= 1 / 255);
  for (const mode of ["rigid", "normal", "distort"]) {
    const v = T.mlsDeform(new Float64Array([30, 30, 60, 45]), [25, 25, 75, 55, 50, 40], [25, 25, 75, 55, 50, 40], mode);
    near(v[0], 30, 1e-9); near(v[3], 45, 1e-9);
  }
  pw.movePin(pw.pins[2].id, 60, 40);
  const moved = pw.deform();
  const vi = [...pw.mesh.verts].findIndex((_, i, a) => i % 2 === 0 && Math.abs(a[i] - 50) < pw.mesh.spacing / 2 && Math.abs(a[i + 1] - 40) < pw.mesh.spacing / 2);
  assert.ok(vi >= 0 && moved[vi] > pw.mesh.verts[vi] + 3, "the vertex near the pin follows it");
});

test("liquify: brushes displace, reconstruct returns the original", () => {
  const src = texture(80, 60);
  const f = new T.LiquifyField({ x: 0, y: 0, w: 80, h: 60 });
  const o = { size: 30, density: 50, pressure: 100, rate: 80 };
  f.stroke("forward", 30, 30, 45, 30, o);
  f.dab("twirl-cw", 50, 30, o); f.dab("bloat", 20, 20, o); f.dab("pucker", 60, 40, o);
  f.stroke("push-left", 40, 50, 40, 40, o);
  assert.ok(f.maxDisplacement() > 1);
  const warped = T.applyLiquify(src, f);
  assert.ok(maxDiff(src, warped, { x: 0, y: 0, w: 80, h: 60 }) > 0.05);
  // the reconstruct brush pulls back toward the original
  const before = f.maxDisplacement();
  for (let i = 0; i < 40; i++) f.dab("reconstruct", 40, 30, { ...o, size: 200, rate: 100 });
  assert.ok(f.maxDisplacement() < before * 0.01);
  f.reconstructAll(1);
  assert.equal(maxDiff(src, T.applyLiquify(src, f), { x: 0, y: 0, w: 80, h: 60 }), 0);
  // frozen areas do not move
  const g = new T.LiquifyField({ x: 0, y: 0, w: 80, h: 60 });
  g.dab("freeze", 40, 30, { ...o, size: 40, rate: 100 });
  g.dab("freeze", 40, 30, { ...o, size: 40, rate: 100 });
  g.stroke("forward", 30, 30, 50, 30, o);
  const [dx] = g.at(40.5, 30.5);
  near(dx, 0, 1e-6);
});

test("seam carving removes low-energy columns first and keeps protected ones", () => {
  // columns 0–9 textured, 10–19 flat, 20–29 textured
  const w = 30, h = 12, px = new Float32Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, flat = x >= 10 && x < 20;
    const v = flat ? 0.5 : ((x * 37 + y * 11) % 7) / 7;
    px[i] = px[i + 1] = px[i + 2] = v; px[i + 3] = 1;
  }
  const out = T.contentAwareScale(px, w, h, 22, h);
  // the textured columns survive untouched at both ends
  for (let y = 0; y < h; y++) for (const [sx, dx] of [[0, 0], [9, 9], [20, 12], [29, 21]]) near(out[(y * 22 + dx) * 4], px[(y * w + sx) * 4], 1e-6, `row ${y} col ${sx}`);
  // growing duplicates cheap seams: size right, ends unchanged
  const big = T.contentAwareScale(px, w, h, 36, h);
  assert.equal(big.length, 36 * h * 4);
  near(big[0], px[0], 1e-6);
  // amount 0 = normal scale
  const plain = T.contentAwareScale(px, w, h, 15, 6, { amount: 0 });
  assert.equal(plain.length, 15 * 6 * 4);
  // a protect plane on the flat band makes seams take texture instead
  const prot = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 10; x < 20; x++) prot[y * w + x] = 1;
  const kept = T.contentAwareScale(px, w, h, 25, h, { protect: prot });
  let flatCols = 0;
  for (let x = 0; x < 25; x++) { let flat = true; for (let y = 0; y < h; y++) if (Math.abs(kept[(y * 25 + x) * 4] - 0.5) > 1e-6) flat = false; if (flat) flatCols++; }
  assert.ok(flatCols >= 10, `${flatCols} flat columns kept`);
});

test("phase correlation finds a known shift; RANSAC recovers a rotation", () => {
  const w = 128, h = 96, a = new Float32Array(w * h), b = new Float32Array(w * h);
  const f = (x, y) => Math.sin(x * 0.3) * Math.cos(y * 0.23) + 0.5 * Math.sin((x + 2 * y) * 0.11) + (((x * 13) ^ (y * 7)) % 5) * 0.05;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { a[y * w + x] = f(x, y); b[y * w + x] = f(x - 7, y + 4); }
  const r = T.phaseCorrelate(a, b, w, h);
  near(r.dx, 7, 0.3); near(r.dy, -4, 0.3);
  // features on a rotated copy
  const S = 160, img = new Float32Array(S * S), rot = new Float32Array(S * S), ang = 0.12, M = T.chain(T.translate(80, 80), T.rotate(ang), T.translate(-80, -80)), inv = T.invert(M);
  const g = (x, y) => { let v = 0; for (let k = 0; k < 9; k++) { const cx = 30 + ((k * 47) % 100), cy = 30 + ((k * 71) % 100); v += Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / 30) * (k % 2 ? 1 : -1); } return v + (Math.floor(x / 20) + Math.floor(y / 20)) % 2 * 0.5; };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { img[y * S + x] = g(x, y); const [u, v] = T.apply(inv, x, y); rot[y * S + x] = g(u, v); }
  const fa = T.describe(img, S, S, T.harris(img, S, S)), fb = T.describe(rot, S, S, T.harris(rot, S, S));
  const pairs = T.matchFeatures(fa, fb);
  const res = T.ransac(pairs.map(([i]) => [fa[i].x, fa[i].y]), pairs.map(([, j]) => [fb[j].x, fb[j].y]), "similarity");
  assert.ok(res, "a model is found");
  near(Math.atan2(res.m[3], res.m[0]), ang, 0.03);
});

/** A small document with markers on a layer, its mask, the selection, a channel and guides. */
function markedDoc() {
  const doc = new ImageDocument({ width: 64, height: 48, background: "transparent" });
  doc.change("setup", () => {
    const l = doc.add(doc.newPixelLayer("A"));
    l.raster.fill({ x: 10, y: 20, w: 1, h: 1 }, [1, 0, 0, 1]);
    l.mask = { mask: dot(doc, 10, 20), enabled: true, linked: true, density: 1, feather: 0 };
    doc.selection = dot(doc, 10, 20);
    doc.channels.push({ id: "c1", name: "Alpha 1", mask: dot(doc, 10, 20), visible: false, color: [1, 0, 0, 1], opacity: 0.5 });
    doc.guides.push({ id: "g1", axis: "x", pos: 10 }, { id: "g2", axis: "y", pos: 20 });
    doc.paths.push({ id: "p1", name: "Path", path: { subpaths: [{ closed: false, anchors: [{ x: 10, y: 20, ix: 10, iy: 20, ox: 10, oy: 20, type: "corner" }] }] } });
  });
  return doc;
}
function assertAligned(doc, x, y, label) {
  const l = doc.layers[0];
  assert.ok(opaqueAt(l.raster, x, y), `${label}: layer pixel at ${x},${y}`);
  assert.deepEqual(where(l.mask.mask), [[x, y]], `${label}: mask`);
  assert.deepEqual(where(doc.selection), [[x, y]], `${label}: selection`);
  assert.deepEqual(where(doc.channels[0].mask), [[x, y]], `${label}: channel`);
  const gx = doc.guides.find((g) => g.axis === "x"), gy = doc.guides.find((g) => g.axis === "y");
  assert.ok(gx && gy, `${label}: guides kept`);
  near(gx.pos, x, 1e-9, `${label}: x guide`); near(gy.pos, y, 1e-9, `${label}: y guide`);
  const a = doc.paths[0].path.subpaths[0].anchors[0];
  near(a.x, x, 1e-9); near(a.y, y, 1e-9);
}

test("canvas operations keep layers, masks, selection, channels, guides and paths aligned, one step each", () => {
  const steps = (doc) => doc.history.index;
  // canvas size, anchored bottom right: everything moves by the growth
  let doc = markedDoc(), n = steps(doc);
  assert.ok(T.canvasSize(doc, { width: 84, height: 58, anchor: 8 }));
  assert.equal(steps(doc), n + 1);
  assert.equal(doc.width, 84);
  assertAligned(doc, 30, 30, "canvas size");
  doc.undo();
  assert.equal(doc.width, 64);
  assertAligned(doc, 10, 20, "canvas size undo");
  // crop
  doc = markedDoc(); n = steps(doc);
  T.crop(doc, { x: 4, y: 6, w: 30, h: 30 });
  assert.equal(steps(doc), n + 1);
  assert.deepEqual([doc.width, doc.height], [30, 30]);
  assertAligned(doc, 6, 14, "crop");
  // rotate 90° clockwise: (x, y) → (h − 1 − y, x) for pixels, (h − y, x) for points; guides swap axes
  doc = markedDoc();
  T.rotateCanvas(doc, 90);
  assert.deepEqual([doc.width, doc.height], [48, 64]);
  const l = doc.layers[0];
  assert.ok(opaqueAt(l.raster, 47 - 20, 10));
  assert.deepEqual(where(l.mask.mask), [[27, 10]]);
  assert.deepEqual(where(doc.selection), [[27, 10]]);
  assert.equal(doc.guides.find((g) => g.axis === "x").pos, 48 - 20);
  assert.equal(doc.guides.find((g) => g.axis === "y").pos, 10);
  T.rotateCanvas(doc, -90);
  assertAligned(doc, 10, 20, "rotate back");
  // flip
  doc = markedDoc();
  T.flipCanvas(doc, "h");
  assert.deepEqual(where(doc.selection), [[53, 20]]);
  // image size 200 % nearest: a pixel becomes 2 × 2
  doc = markedDoc(); n = steps(doc);
  T.imageSize(doc, { percent: 200, method: "nearest" });
  assert.equal(steps(doc), n + 1);
  assert.deepEqual([doc.width, doc.height], [128, 96]);
  assert.deepEqual(where(doc.selection), [[20, 40], [21, 40], [20, 41], [21, 41]]);
  assert.ok(opaqueAt(doc.layers[0].raster, 21, 41));
  assert.equal(doc.guides.find((g) => g.axis === "x").pos, 20);
  // resolution only
  doc = markedDoc();
  T.imageSize(doc, { resample: false, print: { width: 1, unit: "in" } });
  assert.equal(doc.dpi, 64); assert.equal(doc.width, 64);
  // trim transparent borders: only the marker remains
  doc = markedDoc(); n = steps(doc);
  assert.ok(T.trim(doc));
  assert.equal(steps(doc), n + 1);
  assert.deepEqual([doc.width, doc.height], [1, 1]);
  assertAligned(doc, 0, 0, "trim");
  // reveal all
  doc = markedDoc();
  doc.change("move", () => { doc.layers[0].raster.ox = 60; });
  assert.ok(T.revealAll(doc));
  assert.equal(doc.width, 71);
  // straighten: a line at 10° becomes level, the canvas is cropped inside the turned image
  doc = new ImageDocument({ width: 100, height: 60 }); n = steps(doc);
  T.straighten(doc, [0, 0, 100, 100 * Math.tan((10 * Math.PI) / 180)]);
  assert.equal(steps(doc), n + 1);
  assert.ok(doc.width < 100 && doc.height < 60);
  const c = D.renderRegion(doc, doc.bounds);
  for (let i = 3; i < c.length; i += 4) assert.ok(c[i] > 0.99, "no empty corners after the crop");
  // perspective crop
  doc = markedDoc();
  T.perspectiveCrop(doc, [[2, 4], [62, 4], [62, 44], [2, 44]]);
  assert.deepEqual([doc.width, doc.height], [60, 40]);
  assertAligned(doc, 8, 16, "perspective crop");
});

test("canvas size fills the new area of the background with the extension color", () => {
  const doc = new ImageDocument({ width: 20, height: 20, background: [0, 0, 1, 1] });
  T.canvasSize(doc, { width: 30, height: 20, anchor: 3, color: [1, 0, 0, 1] });
  const bg = doc.layers[0].raster;
  assert.deepEqual(bg.get(25, 10), [1, 0, 0, 1]);
  assert.deepEqual(bg.get(5, 10), [0, 0, 1, 1]);
});

test("free transform: handles, proportional corners, 15° steps, one step, undo", () => {
  const doc = new ImageDocument({ width: 200, height: 200, background: "transparent" });
  doc.change("layer", () => { const l = doc.add(doc.newPixelLayer("A")); l.raster.fill({ x: 50, y: 50, w: 40, h: 20 }, [0, 1, 0, 1]); });
  const t = T.FreeTransform.begin(doc);
  assert.deepEqual(t.box, { x: 50, y: 50, w: 40, h: 20 });
  assert.equal(t.hit(90, 70), "se");
  assert.equal(t.hit(60, 55), "move");
  assert.equal(t.hit(70, 60), "ref");
  assert.equal(t.hit(120, 120), "rotate");
  // corner drag: proportional by default, Shift frees it
  t.down(90, 70); t.move(130, 75); t.up();
  const n = t.numeric();
  near(n.w, n.h, 1e-6);
  t.down(t.quad()[2][0], t.quad()[2][1]); t.move(t.quad()[2][0] + 10, t.quad()[2][1], { shift: true }); t.up();
  assert.ok(Math.abs(t.numeric().w - t.numeric().h) > 1);
  // rotate with Shift snaps to 15°
  t.matrix = T.identity();
  t.down(120, 120); t.move(118, 125, { shift: true }); t.up();
  const a = t.numeric().angle;
  near(Math.round(a / 15) * 15, a, 1e-6);
  // Ctrl on a corner distorts (only that corner moves)
  t.matrix = T.identity();
  t.down(90, 70); t.move(100, 90, { ctrl: true }); t.up();
  const q = t.quad();
  near(q[2][0], 100, 1e-6); near(q[2][1], 90, 1e-6); near(q[0][0], 50, 1e-6); near(q[1][1], 50, 1e-6);
  // commit: one step; undo restores
  t.matrix = T.translate(10, 5);
  const before = doc.history.index;
  t.commit();
  assert.equal(doc.history.index, before + 1);
  const l = doc.layers[0];
  assert.deepEqual(l.raster.bounds(), { x: 60, y: 55, w: 40, h: 20 });
  doc.undo();
  assert.deepEqual(l.raster.bounds(), { x: 50, y: 50, w: 40, h: 20 });
  // Escape: nothing changes
  const c = T.FreeTransform.begin(doc);
  c.rotate90(1); c.cancel();
  assert.equal(c.commit(), null);
  // flips and 90° turns about the center are exact
  const f = T.FreeTransform.begin(doc);
  f.rotate90(1);
  f.commit();
  assert.deepEqual(l.raster.bounds(), { x: 60, y: 40, w: 20, h: 40 });
});

test("free transform of a selection floats the pixels, cuts the hole and moves the selection", () => {
  const doc = new ImageDocument({ width: 100, height: 100, background: "transparent" });
  doc.change("layer", () => { const l = doc.add(doc.newPixelLayer("A")); l.raster.fill({ x: 0, y: 0, w: 100, h: 100 }, [0, 0, 1, 1]); l.raster.fill({ x: 20, y: 20, w: 10, h: 10 }, [1, 0, 0, 1]); });
  doc.change("select", () => { doc.selection = select.rectMask(doc, { x: 20, y: 20, w: 10, h: 10 }); });
  const t = T.FreeTransform.begin(doc);
  assert.equal(t.target, "selection");
  // the preview cuts the hole without changing the document
  const ro = t.renderOptions();
  assert.equal(ro.override.get(doc.layers[0].id)({ x: 25, y: 25, w: 1, h: 1 })[3], 0);
  t.matrix = T.translate(40, 0);
  const n = doc.history.index;
  t.commit();
  assert.equal(doc.history.index, n + 1);
  const r = doc.layers[0].raster;
  assert.deepEqual(r.get(65, 25), [1, 0, 0, 1]);
  assert.equal(r.get(25, 25)[3], 0, "the hole is transparent");
  assert.deepEqual(r.get(10, 10), [0, 0, 1, 1]);
  assert.deepEqual(doc.selection.bounds(), { x: 60, y: 20, w: 10, h: 10 });
  // Transform Again repeats the matrix
  T.transformAgain(doc);
  assert.deepEqual(r.get(100, 25), [1, 0, 0, 1]);
  assert.equal(r.get(65, 25)[3], 0);
});

test("free transform targets: shape path, vector mask, smart object matrix, layer mask, several layers", () => {
  const doc = new ImageDocument({ width: 100, height: 100, background: "transparent" });
  let shape, smart, px;
  doc.change("setup", () => {
    shape = doc.add(doc.newShape(D.rectPath(10, 10, 20, 20), { type: "solid", color: [1, 0, 0, 1] }, "S"));
    smart = doc.add(doc.newSmart({ doc: null, width: 50, height: 40 }, [1, 0, 5, 0, 1, 5, 0, 0, 1], "Smart"));
    px = doc.add(doc.newPixelLayer("P"));
    px.raster.fill({ x: 60, y: 60, w: 10, h: 10 }, [0, 1, 0, 1]);
    px.mask = { mask: dot(doc, 65, 65), enabled: true, linked: false, density: 1, feather: 0 };
  });
  // shape: the path moves, not just pixels
  doc.setActive(shape.id);
  T.transformBy(doc, T.scale(2));
  assert.equal(shape.path.subpaths[0].anchors[2].x, 60);
  // smart object: its matrix changes, the source is untouched
  doc.setActive(smart.id);
  T.transformBy(doc, T.translate(3, 4));
  assert.deepEqual(smart.matrix, [1, 0, 8, 0, 1, 9, 0, 0, 1]);
  assert.equal(smart.source.width, 50);
  // layer mask only
  doc.setActive(px.id);
  T.transformBy(doc, T.translate(10, 0), { target: "mask" });
  assert.deepEqual(where(px.mask.mask), [[75, 65]]);
  assert.ok(opaqueAt(px.raster, 65, 65), "the pixels stayed");
  // two layers at once share one box
  doc.setActive(shape.id); doc.setActive(px.id, true);
  const t = T.FreeTransform.begin(doc);
  assert.equal(t.items.length, 2);
  t.matrix = T.translate(1, 0);
  t.commit();
  assert.ok(opaqueAt(px.raster, 70, 65));
});

test("warp mode commits through the mesh; puppet and liquify tools make one step", () => {
  const doc = new ImageDocument({ width: 120, height: 80, background: "transparent" });
  let l;
  doc.change("layer", () => { l = doc.add(doc.newPixelLayer("A")); l.raster.write(20, 20, 60, 40, texture(60, 40).read(0, 0, 60, 40)); });
  const t = T.FreeTransform.begin(doc);
  t.setWarpStyle("arc", 40);
  const n = doc.history.index;
  t.commit();
  assert.equal(doc.history.index, n + 1);
  assert.ok(l.raster.bounds().x < 20, "the arc widens the top");
  doc.undo();

  T.installTransformTools();
  const ids = allTools().map((x) => x.id);
  for (const id of ["transform", "crop", "perspective-crop", "puppet-warp", "liquify"]) assert.ok(ids.includes(id), id);
  // puppet tool: two pins, drag one
  const ctx = headlessContext(doc, {});
  T.puppetTool.activate(ctx);
  T.puppetTool.down(ctx, sample(25, 25)); T.puppetTool.up(ctx, sample(25, 25));
  T.puppetTool.down(ctx, sample(70, 50)); T.puppetTool.move(ctx, sample(80, 50)); T.puppetTool.up(ctx, sample(80, 50));
  assert.ok(T.puppetTool.pending(ctx));
  const n2 = doc.history.index;
  T.puppetTool.commit(ctx);
  assert.equal(doc.history.index, n2 + 1);
  // liquify tool
  const lc = headlessContext(doc, { brush: "forward", size: 40, density: 50, pressure: 100, rate: 80 });
  T.liquifyTool.down(lc, sample(50, 40)); T.liquifyTool.move(lc, sample(60, 40)); T.liquifyTool.up(lc, sample(60, 40));
  T.liquifyTool.commit(lc);
  assert.equal(doc.history.index, n2 + 2);
  // transform tool through options: numeric angle
  const tc = headlessContext(doc, { method: "bilinear" });
  T.transformTool.activate(tc);
  tc.setOption("angle", 90);
  T.transformTool.commit(tc);
  assert.equal(doc.history.index, n2 + 3);
});

test("crop tool: drag a box, straighten line, Enter crops; content-aware hook gets the new area", () => {
  const doc = new ImageDocument({ width: 80, height: 60 });
  let got = null;
  const ctx = headlessContext(doc, { ratio: "free", deleteCropped: true, contentAware: true });
  ctx.shared.fill = { contentAware: (d, m) => { got = m; } };
  T.cropTool.activate(ctx);
  // drag the bottom-right handle inward
  T.cropTool.down(ctx, sample(80, 60)); T.cropTool.move(ctx, sample(50, 40)); T.cropTool.up(ctx, sample(50, 40));
  T.cropTool.commit(ctx);
  assert.deepEqual([doc.width, doc.height], [50, 40]);
  assert.equal(got, null, "no new area");
  // grow past the canvas: the hook receives the exposed pixels
  T.cropTool.down(ctx, sample(50, 40)); T.cropTool.move(ctx, sample(60, 40)); T.cropTool.up(ctx, sample(60, 40));
  T.cropTool.commit(ctx);
  assert.equal(doc.width, 60);
  assert.ok(got && got.data[10 * 60 + 55] === 255 && got.data[10 * 60 + 5] === 0);
  // ratio 1:1 keeps a square
  const sq = headlessContext(new ImageDocument({ width: 80, height: 60 }), { ratio: "1:1" });
  T.cropTool.activate(sq);
  T.cropTool.down(sq, sample(80, 30)); T.cropTool.move(sq, sample(40, 30)); T.cropTool.up(sq, sample(40, 30));
  const s = sq.shared.crop.rect;
  near(s.w, s.h, 1e-6);
});

test("perspective warp: an unmoved plane is the identity; moved corners carry the pixels", () => {
  const src = texture(60, 40, 10, 10);
  const pw = new T.PerspectiveWarp();
  pw.addQuad([[10, 10], [70, 10], [70, 50], [10, 50]]);
  pw.addQuad([[70, 10], [100, 10], [100, 50], [71, 50]]);
  assert.deepEqual(pw.quads[1].src[3], [70, 50], "corners snap and become shared");
  pw.mode = "warp";
  assert.ok(maxDiff(src, pw.render(src), { x: 10, y: 10, w: 60, h: 40 }) <= 1 / 255);
  pw.moveCorner(0, 1, 75, 5);
  assert.deepEqual(pw.quads[1].dst[0], [75, 5], "the shared corner moved too");
  pw.moveCorner(0, 0, 12, 12);
  pw.straighten("vertical");
  const q = pw.quads[0].dst;
  near(q[0][0], q[3][0], 1e-9);
});

test("auto-align (reposition) and auto-blend (stack) in one step each", () => {
  const doc = new ImageDocument({ width: 96, height: 80, background: "transparent" });
  let a, b;
  doc.change("layers", () => {
    a = doc.add(doc.newPixelLayer("A")); a.raster.write(0, 0, 96, 80, texture(96, 80).read(0, 0, 96, 80));
    b = doc.add(doc.newPixelLayer("B")); b.raster.write(0, 0, 96, 80, texture(96, 80).read(-5, -3, 96, 80));
  });
  const n = doc.history.index;
  const res = T.autoAlign(doc, [a.id, b.id], "reposition", { method: "bilinear" });
  assert.equal(doc.history.index, n + 1);
  const m = res.get(b.id);
  near(m[2], -5, 0.6); near(m[5], -3, 0.6);
  // stack: A sharp on the left, B sharp on the right
  const d2 = new ImageDocument({ width: 64, height: 32, background: "transparent" });
  let s1, s2;
  d2.change("layers", () => {
    s1 = d2.add(d2.newPixelLayer("near")); s2 = d2.add(d2.newPixelLayer("far"));
    const px1 = new Float32Array(64 * 32 * 4), px2 = new Float32Array(64 * 32 * 4);
    for (let y = 0; y < 32; y++) for (let x = 0; x < 64; x++) {
      const i = (y * 64 + x) * 4, sharp = (x + y) % 2 ? 1 : 0;
      px1[i] = px1[i + 1] = px1[i + 2] = x < 32 ? sharp : 0.5; px1[i + 3] = 1;
      px2[i] = px2[i + 1] = px2[i + 2] = x >= 32 ? sharp : 0.5; px2[i + 3] = 1;
    }
    s1.raster.write(0, 0, 64, 32, px1); s2.raster.write(0, 0, 64, 32, px2);
  });
  const n2 = d2.history.index;
  T.autoBlend(d2, [s1.id, s2.id], { method: "stack" });
  assert.equal(d2.history.index, n2 + 1);
  assert.ok(s2.mask.mask.get(50, 16) > 200 && s2.mask.mask.get(10, 16) < 50, "the top layer shows where it is sharp");
  // panorama: two overlapping strips get complementary masks
  const d3 = new ImageDocument({ width: 60, height: 20, background: "transparent" });
  let p1, p2;
  d3.change("layers", () => { p1 = d3.add(d3.newPixelLayer("L")); p1.raster.fill({ x: 0, y: 0, w: 40, h: 20 }, [1, 0, 0, 1]); p2 = d3.add(d3.newPixelLayer("R")); p2.raster.fill({ x: 20, y: 0, w: 40, h: 20 }, [0, 0, 1, 1]); });
  T.autoBlend(d3, [p1.id, p2.id], { method: "panorama", seamless: true });
  assert.ok(p2.mask.mask.get(55, 10) === 255 && p2.mask.mask.get(22, 10) === 0);
});
