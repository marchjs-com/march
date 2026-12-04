import { test } from "node:test";
import assert from "node:assert/strict";
const G = await import("./grade.ts");
const W = await import("./windows.ts");
const L = await import("./lut.ts");
const A = await import("./aces.ts");
const M = await import("./match.ts");
const S = await import("./scopes.ts");

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} ≈ ${b}`);
const near3 = (a, b, eps = 1e-6) => a.forEach((v, i) => near(v, b[i], eps));
const withCorr = (params, n = 1) => G.updateNode(G.createGraph(n), "n1", { corrector: G.corrector(params) });
const img = (w, h, fn) => {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = fn(x, y), i = (y * w + x) * 4; data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2]; data[i + 3] = 255; }
  return { data, width: w, height: h };
};

test("neutral graph is identity (evaluate, 8-bit and float fast paths)", () => {
  const g = G.createGraph(3);
  for (const c of [[0, 0, 0], [0.18, 0.5, 0.9], [1, 1, 1], [-0.1, 2.5, 0.3]]) near3(G.evaluate(g, ...c), c);
  const im = img(16, 4, (x, y) => [x * 16, y * 60, 255 - x * 16]), copy = im.data.slice();
  G.applyToImageData(g, im);
  assert.deepEqual(im.data, copy);
  const f = { data: new Float32Array([0.1, 0.2, 0.3, 1, 0.9, 0.05, 0.6, 0.5]), width: 2, height: 1 };
  const fc = f.data.slice();
  G.applyToImageData(g, f);
  f.data.forEach((v, i) => near(v, fc[i]));
  // Neutral parallel and layer nodes are identity too.
  let s = G.split(G.createGraph(1), "n1", "parallel"); assert.ok(s.ok);
  near3(G.evaluate(s.graph, 0.3, 0.6, 0.1), [0.3, 0.6, 0.1]);
  s = G.split(G.createGraph(1), "n1", "layer"); assert.ok(s.ok);
  near3(G.evaluate(s.graph, 0.3, 0.6, 0.1), [0.3, 0.6, 0.1]);
});

test("lift / gamma / gain / offset follow the documented formulas", () => {
  const x = 0.4;
  near(G.evaluate(withCorr({ primaries: { lift: { master: 0.1 } } }), x, x, x)[0], x + 0.1 * (1 - x)); // 0.46
  near(G.evaluate(withCorr({ primaries: { gain: { r: 0.5 } } }), x, x, x)[0], 0.6);
  near(G.evaluate(withCorr({ primaries: { gamma: { master: 1 } } }), x, x, x)[0], Math.sqrt(x)); // Γ = 2
  near(G.evaluate(withCorr({ primaries: { offset: { b: 0.05, master: 0.05 } } }), x, x, x)[2], 0.5);
  const all = G.evaluate(withCorr({ primaries: { offset: { master: 0.1 }, lift: { master: 0.1 }, gain: { master: 0.2 }, gamma: { master: 0.25 } } }), x, x, x)[0];
  const o = x + 0.1, lg = 1.2 * (o + 0.1 * (1 - o));
  near(all, lg ** (1 / 1.25));
  // Lift keeps white, gain keeps black.
  near(G.evaluate(withCorr({ primaries: { lift: { master: 0.3 } } }), 1, 1, 1)[0], 1);
  near(G.evaluate(withCorr({ primaries: { gain: { master: 0.7 } } }), 0, 0, 0)[0], 0);
  // Contrast keeps the pivot; saturation 0 gives luma.
  near(G.evaluate(withCorr({ primaries: { contrast: 1.5, pivot: 0.18 } }), 0.18, 0.18, 0.18)[1], 0.18);
  near(G.evaluate(withCorr({ primaries: { contrast: 2, pivot: 0.18 } }), 0.36, 0.36, 0.36)[0], 0.72);
  near3(G.evaluate(withCorr({ primaries: { saturation: 0 } }), 1, 0, 0), [0.2126, 0.2126, 0.2126]);
  // Hue 120° rotates red to green-ish (rotation about gray keeps the sum).
  const h = G.evaluate(withCorr({ primaries: { hue: 120 } }), 1, 0, 0);
  near3(h, [0, 1, 0], 1e-9);
});

test("curves: identity points skip, S-curve is monotone and keeps the ends", () => {
  near3(G.evaluate(withCorr({ curves: { master: [{ x: 0.5, y: 0.5 }] } }), 0.3, 0.6, 0.9), [0.3, 0.6, 0.9]);
  const g = withCorr({ curves: { master: [{ x: 0.25, y: 0.15 }, { x: 0.75, y: 0.85 }] } });
  let prev = -1;
  for (let i = 0; i <= 20; i++) { const v = G.evaluate(g, i / 20, 0, 0)[0]; assert.ok(v >= prev); prev = v; }
  near(G.evaluate(g, 0, 0, 0)[0], 0); near(G.evaluate(g, 1, 1, 1)[0], 1);
  near(G.evaluate(g, 0.25, 0, 0)[0], 0.15, 2e-3);
  // Channel curve only touches its channel.
  const r = G.evaluate(withCorr({ curves: { r: [{ x: 0.5, y: 0.7 }] } }), 0.5, 0.5, 0.5);
  near(r[0], 0.7, 2e-3); near(r[1], 0.5);
});

test("qualifier keys known hues; window softness falls off", () => {
  const sel = (hue, extra = {}) => withCorr({ primaries: { saturation: 0 }, qualifier: G.qualifier({ hue, hueWidth: 40, hueSoft: 10, ...extra }) });
  const red = sel(0);
  near3(G.evaluate(red, 1, 0, 0), [0.2126, 0.2126, 0.2126]); // keyed → graded
  near3(G.evaluate(red, 0, 0, 1), [0, 0, 1]); // blue untouched
  near3(G.evaluate(sel(240), 0, 0, 1), [0.0722, 0.0722, 0.0722]);
  near3(G.evaluate(sel(0, { invert: true }), 0, 0, 1), [0.0722, 0.0722, 0.0722]);
  // 25° from center (half width 20, soft 10): partial key.
  const k25 = G.evaluate(red, 1, 25 / 60, 0); // hue 25°: half the soft band → key 0.5
  near(k25[2], 0.5 * (0.2126 + 0.7152 * 25 / 60));

  const win = W.powerWindow("ellipse", { x: 0.5, y: 0.5, width: 0.5, height: 0.5 }, { softIn: 0, softOut: 0.1 });
  const w = 100, h = 100;
  near(W.mask(win, 50, 50, w, h), 1);
  near(W.mask(win, 74, 50, w, h), 1); // inside radius 25
  const m30 = W.mask(win, 80, 50, w, h), m33 = W.mask(win, 83, 50, w, h);
  assert.ok(m30 < 1 && m33 < m30 && m33 > 0, `${m30} ${m33}`);
  near(W.mask(win, 36 + 50, 50, w, h), 0); // beyond 25 + 10
  near(W.mask({ ...win, invert: true }, 50, 50, w, h), 0);
  near(W.mask(W.powerWindow("rect", {}, { softOut: 0 }), 74, 74, w, h), 1);
  near(W.mask(W.powerWindow("rect", {}, { softOut: 0 }), 76, 50, w, h), 0);
  near(W.mask(W.powerWindow("rect", { rotation: 45 }, { softOut: 0 }), 76, 50, w, h), 1); // rotated corner reaches further
  const tri = W.powerWindow("polygon", {}, { softOut: 0, points: [{ x: -0.5, y: 0.5 }, { x: 0.5, y: 0.5 }, { x: 0, y: -0.5 }] });
  near(W.mask(tri, 50, 60, w, h), 1); near(W.mask(tri, 30, 30, w, h), 0);
  near(W.mask(W.powerWindow("gradient", {}, { softIn: 0.1, softOut: 0.1 }), 50, 50, w, h), 0.5);
  // Window inside a grade: inside graded, outside untouched.
  const gw = withCorr({ primaries: { gain: { master: 1 } }, window: W.powerWindow("rect", {}, { softOut: 0 }) });
  near(G.evaluate(gw, 0.2, 0.2, 0.2, 50, 50, { width: 100, height: 100 })[0], 0.4);
  near(G.evaluate(gw, 0.2, 0.2, 0.2, 5, 5, { width: 100, height: 100 })[0], 0.2);
});

test("tracked window keys interpolate", () => {
  const base = W.powerWindow("ellipse", { x: 0.2, y: 0.5 });
  const t = W.bakeTrack(base, (f) => (f === 3 ? null : { x: 0.1 + f * 0.05, y: 0.5, scale: 1 + f * 0.1, rotation: f * 10 }), 0, 4);
  assert.equal(t.keys.length, 4);
  const at2 = W.windowAt(t, 2), at35 = W.windowAt(t, 3.5);
  near(at2.transform.x, 0.3); near(at2.transform.width, 0.5 * 1.2); near(at2.transform.rotation, 20);
  near(at35.transform.x, 0.2 + 0.175); // halfway between frame 2 (0.1) and 4 (0.2)
  near(W.windowAt(t, 99).transform.x, 0.4);
});

test("graph edits refuse cycles and bad ports; remove bridges", () => {
  let g = G.createGraph(2);
  assert.equal(G.connect(g, "n2", "n1").ok, false);
  assert.equal(G.connect(g, "n1", "n1").ok, false);
  assert.equal(G.connect(g, "in", "n1", 3).ok, false);
  assert.equal(G.connect(g, "out", "n1").ok, false);
  const r = G.removeNode(g, "n1"); assert.ok(r.ok);
  assert.deepEqual(r.graph.edges.find((e) => e.to === "n2"), { from: "in", to: "n2", port: 0 });
  assert.equal(G.removeNode(g, "in").ok, false);
  const ins = G.insertSerial(g, "n1", G.corrector({ primaries: { gain: { master: 1 } } }), "x"); assert.ok(ins.ok);
  near(G.evaluate(ins.graph, 0.25, 0.25, 0.25)[0], 0.5);
  const clip = G.withGrade({ id: "c", source: { media: "m" }, start: 0, in: 0, out: 1, effects: [{ id: "blur", params: {} }] }, g);
  assert.equal(clip.effects.length, 2);
  assert.equal(G.gradeOf(clip), g);
  // Bad graph data evaluates as identity instead of throwing.
  near3(G.evaluate({ version: 1, nodes: [], edges: [] }, 0.1, 0.2, 0.3), [0.1, 0.2, 0.3]);
  // Parallel averages, layer blends.
  const p = G.split(withCorr({ primaries: { gain: { master: 1 } } }), "n1", "parallel"); assert.ok(p.ok);
  near(G.evaluate(p.graph, 0.2, 0.2, 0.2)[0], 0.3);
  const l = G.split(withCorr({ primaries: { gain: { master: 1 } } }), "n1", "layer"); assert.ok(l.ok);
  const lid = l.graph.nodes.find((n) => n.kind === "layer").id;
  near(G.evaluate(G.updateNode(l.graph, lid, { blend: "multiply" }), 0.5, 0.5, 0.5)[0], 0.5); // 1.0 * 0.5
  near(G.evaluate(G.updateNode(l.graph, lid, { blend: "screen", opacity: 0.5 }), 0.5, 0.5, 0.5)[0], 1); // lo = 1, hi = 0.5: screen = 1
});

test("qualifier blur pre-pass smooths the key on the CPU path", () => {
  const im = img(20, 1, (x) => (x < 10 ? [255, 0, 0] : [0, 0, 255]));
  const g = withCorr({ primaries: { saturation: 0 }, qualifier: G.qualifier({ hue: 0, hueWidth: 40, blur: 3 }) });
  G.applyToImageData(g, im);
  const blue = (x) => im.data[x * 4 + 2];
  assert.equal(blue(0), im.data[0 + 1]); // gray far inside the key
  assert.equal(blue(19), 255); // untouched far outside
  assert.ok(im.data[9 * 4] > 0 && im.data[9 * 4] < 255 && im.data[9 * 4 + 2] > 0); // edge pixel is a blend
});

test(".cube parse / write round trip, errors, tetrahedral == trilinear on identity", () => {
  const id = L.identityLut(5);
  const txt = L.writeCube({ ...id, title: "Ident" }, { comments: ["made by test"] });
  const p = L.parseCube(txt);
  assert.ok(p.ok);
  assert.equal(p.lut.size, 5); assert.equal(p.lut.title, "Ident");
  p.lut.data.forEach((v, i) => near(v, id.data[i]));
  const o1 = [0, 0, 0], o2 = [0, 0, 0];
  for (const c of [[0.1, 0.7, 0.33], [0.9, 0.05, 0.5], [0.42, 0.42, 0.9]]) {
    near3(L.applyLut(id, ...c, o1, "tetrahedral"), c, 1e-6);
    near3(L.applyLut(id, ...c, o2, "trilinear"), o1, 1e-6);
  }
  const one = L.parseCube("# 1D\nLUT_1D_SIZE 3\nDOMAIN_MIN 0 0 0\nDOMAIN_MAX 2 2 2\n0 0 0\n0.5 0.5 0.5\n1 1 1\n");
  assert.ok(one.ok);
  near(L.applyLut(one.lut, 1, 1, 1, [0, 0, 0])[0], 0.5);
  assert.ok(L.parseCube(L.writeCube(one.lut)).ok);
  for (const bad of ["", "LUT_3D_SIZE 99\n", "LUT_3D_SIZE 2\n0 0 0\n", "LUT_3D_SIZE 2\n0 0 x\n", "0 0 0\n", "LUT_1D_SIZE 2\nLUT_3D_SIZE 2\n", "LUT_1D_SIZE 2\nDOMAIN_MIN 1 1 1\nDOMAIN_MAX 0 0 0\n0 0 0\n1 1 1\n", null])
    assert.equal(L.parseCube(bad).ok, false, String(bad));
  const tex = L.lutTexture(one.lut);
  assert.equal(tex.depth, 33); assert.equal(tex.data.length, 33 ** 3 * 3);
  // A baked grade LUT reproduces the grade.
  const g = withCorr({ primaries: { gain: { r: 0.2 }, saturation: 1.2 } });
  const baked = G.bakeGrade(g);
  assert.equal(baked.size, 33);
  near3(L.applyLut(baked, 0.5, 0.25, 0.75, [0, 0, 0]), G.evaluate(g, 0.5, 0.25, 0.75), 1e-3);
});

test("ACES matrices and round trips", () => {
  near3(A.REC709_TO_AP1.slice(0, 3), [0.6131, 0.3395, 0.0474], 2e-4);
  for (const c of [[0.5, 0.2, 0.9], [0, 0, 0], [1, 1, 1], [0.01, 0.99, 0.4]]) {
    near3(A.acescgToSrgb(...A.srgbToAcescg(...c)), c, 1e-9);
    for (const output of ["srgb", "rec709", "p3"])
      for (const working of ["linear", "acescct"]) {
        const pl = A.pipeline({ input: output, working, output, invertInput: true }), w = [0, 0, 0], o = [0, 0, 0];
        pl.toWorking(...c, w); pl.fromWorking(...w, o);
        near3(o, c, 1e-5);
      }
  }
  near(A.acescctDecode(A.acescctEncode(0.18)), 0.18, 1e-12);
  near(A.acescctDecode(A.acescctEncode(0.001)), 0.001, 1e-12);
  near(A.acescctEncode(0.18), 0.4135884, 1e-6);
  // Tone mapping: mid gray lands near 0.1 linear display, white stays below 1.
  assert.ok(A.filmic(0.18) > 0.08 && A.filmic(0.18) < 0.13);
  const pl = A.pipeline({ input: "acescg", working: "linear", output: "srgb" });
  assert.match(pl.glsl, /vec3 aces_toWorking\(vec3 c\)/); assert.match(pl.glsl, /aces_filmic\(/);
});

test("matchGrade moves stats closer", () => {
  const src = img(32, 32, (x, y) => [60 + x * 3, 70 + y * 2, 120]);
  const tgt = img(32, 32, (x, y) => [140 + x * 3, 100 + y * 3, 70 + x]);
  const ss = M.imageStats(src), ts = M.imageStats(tgt);
  const before = M.statsDistance(ss, ts);
  const graded = G.updateNode(G.createGraph(1), "n1", { corrector: M.matchGrade(ss, ts) });
  G.applyToImageData(graded, src);
  const after = M.statsDistance(M.imageStats(src), ts);
  assert.ok(after < before * 0.5, `${after} < ${before}`);
  const st = M.makeStill(graded, ts, { id: "s1", frame: 12 });
  assert.equal(st.label, "s1"); assert.equal(st.stats, ts);
  near3(M.oklabToLinear(...M.linearToOklab(0.2, 0.5, 0.8)), [0.2, 0.5, 0.8], 1e-6);
  assert.equal(M.wipeSide(10, 50, 100, 100, 0.5), 0); assert.equal(M.wipeSide(90, 50, 100, 100, 0.5), 1);
  assert.equal(M.wipeSide(50, 10, 100, 100, 0.5, 90), 0);
  const sb = M.sideBySide(1920, 1080, 1000, 400, 10);
  near(sb.a.width, 495); near(sb.b.x, sb.a.x + 505);
});

test("scope grids sum to the sampled pixel count", () => {
  const im = img(40, 30, (x, y) => [x * 6, y * 8, (x * y) % 256]);
  for (const step of [1, 3]) {
    const n = Math.ceil(40 / step) * Math.ceil(30 / step);
    const sum = (a) => a.reduce((s, v) => s + v, 0);
    const wf = S.waveform(im, { columns: 64, step });
    assert.equal(wf.samples, n); assert.equal(sum(wf.data), n);
    for (const g of S.parade(im, { step })) assert.equal(sum(g.data), n);
    assert.equal(sum(S.vectorscope(im, { step }).data), n);
    const hist = S.histogram(im, { step });
    for (let r = 0; r < 4; r++) assert.equal(sum(hist.data.subarray(r * 256, r * 256 + 256)), n);
  }
  // Gray sits at the vectorscope center; pure white is luma 255.
  const gray = S.vectorscope(img(2, 2, () => [128, 128, 128]));
  assert.equal(gray.data[128 * 256 + 128] + gray.data[127 * 256 + 127] + gray.data[128 * 256 + 127] + gray.data[127 * 256 + 128], 4);
  assert.equal(S.histogram(img(1, 1, () => [255, 255, 255])).data[768 + 255], 1);
  const t = S.vectorscopeTargets();
  assert.ok(t.targets100.R[1] < 127 && t.targets75.R[1] > t.targets100.R[1]); // red is up (+Cr), 75% closer to center
  const st = S.scopeStats(img(2, 1, (x) => (x ? [255, 10, 10] : [0, 50, 60])));
  assert.equal(st.clipLow, 50); assert.equal(st.clipHigh, 50); assert.equal(st.max[0], 255);
  const n = S.normalize(new Uint32Array([0, 1, 1000]));
  assert.equal(n[0], 0); assert.equal(n[2], 255); assert.ok(n[1] > 20); // log lifts faint traces
});

test("toGLSL: one function per node, uniforms match declarations", () => {
  let g = G.createGraph(2);
  g = G.updateNode(g, "n1", { corrector: G.corrector({
    primaries: { lift: { r: 0.05 }, gamma: { master: 0.2 }, contrast: 1.2, saturation: 1.1, hue: 10, temperature: 0.3 },
    curves: { master: [{ x: 0.3, y: 0.25 }], hueSat: [{ x: 0, y: 0.5 }, { x: 0.5, y: -0.2 }], lumSat: [{ x: 0, y: -0.5 }, { x: 1, y: 0 }] },
    qualifier: G.qualifier({ hue: 30, hueWidth: 60 }), window: W.powerWindow("polygon", {}, { points: [{ x: 0, y: 0 }, { x: 0.3, y: 0 }, { x: 0, y: 0.3 }] }), keyMix: "or", lut: { id: "look", mix: 0.5 },
  }) });
  const sp = G.split(g, "n2", "parallel"); assert.ok(sp.ok);
  const ly = G.split(sp.graph, "n1", "layer"); assert.ok(ly.ok);
  const graph = ly.graph;
  const { fragment, uniforms, builtins, vertex } = G.toGLSL(graph, { luts: { look: L.identityLut(9) } });
  assert.match(vertex, /#version 300 es/); assert.match(fragment, /^#version 300 es/);
  const ord = G.order(graph); assert.ok(ord.ok);
  assert.equal(ord.ids.length, graph.nodes.length);
  ord.ids.forEach((id, i) => { assert.match(fragment, new RegExp(`vec3 node_${i}\\(`)); assert.ok(fragment.includes(`// node ${id} `), id); });
  const declared = [...fragment.matchAll(/^uniform\s+(?:highp\s+)?\w+\s+(\w+)/gm)].map((m) => m[1]).sort();
  assert.deepEqual(declared, [...Object.keys(uniforms), ...builtins].sort());
  for (const name of Object.keys(uniforms)) assert.ok(fragment.split(name).length > 2, `${name} is used`);
  assert.ok(uniforms.u_curves.value.data.length % 1024 === 0);
  assert.equal(uniforms.u1_lut.type, "sampler3D");
  assert.match(fragment, /pw_mask\(/); assert.match(fragment, /g_qual\(/);
  // Braces balance (cheap syntax sanity check).
  assert.equal(fragment.split("{").length, fragment.split("}").length);
});

test("applyToImageData matches evaluate on 8-bit sRGB pixels", () => {
  const g = withCorr({ primaries: { gain: { g: -0.3 }, gamma: { master: 0.3 }, saturation: 1.3 }, curves: { master: [{ x: 0.5, y: 0.6 }] } });
  const im = img(8, 1, (x) => [x * 30, 255 - x * 30, 128]);
  const src = im.data.slice();
  G.applyToImageData(g, im);
  const dec = (v) => A.srgbDecode(v / 255), enc = (v) => Math.round(255 * A.srgbEncode(Math.min(1, Math.max(0, v))));
  for (let x = 0; x < 8; x++) {
    const e = G.evaluate(g, dec(src[x * 4]), dec(src[x * 4 + 1]), dec(src[x * 4 + 2]));
    for (let c = 0; c < 3; c++) assert.ok(Math.abs(im.data[x * 4 + c] - enc(e[c])) <= 1);
  }
  // Preview mode (baked 33³ LUT) stays within a couple of code values.
  const pv = img(8, 1, (x) => [x * 30, 255 - x * 30, 128]);
  G.applyToImageData(g, pv, { preview: true });
  pv.data.forEach((v, i) => assert.ok(Math.abs(v - im.data[i]) <= 3, `${i}: ${v} vs ${im.data[i]}`));
});
