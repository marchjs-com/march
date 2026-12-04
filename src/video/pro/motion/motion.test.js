import { test } from "node:test";
import assert from "node:assert/strict";
const C = await import("./comp.ts");
const K = await import("./keys.ts");
const X = await import("./transform.ts");
const T = await import("./text.ts");
const S = await import("./shapes.ts");
const R = await import("./render.ts");
const P = await import("./templates.ts");

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);
const nearV = (a, b, eps = 1e-6) => b.forEach((x, i) => near(a[i], x, eps));
const { stat } = C;
const comp = (layers, rest = {}) => ({ id: "c", name: "C", width: 1920, height: 1080, fps: 30, duration: 10, layers, ...rest });

test("keys: bezier ease against known values, linear, hold, loops, velocity", () => {
  near(K.cubicEase(0.42, 0, 0.58, 1, 0.5), 0.5);
  near(K.cubicEase(0.25, 0.1, 0.25, 1, 0.5), 0.8024, 1e-3); // CSS "ease"
  const eased = { keys: [K.easyEase({ t: 0, v: 0 }), K.easyEase({ t: 1, v: 100 })] };
  near(K.valueAt(eased, 0.25), 15.625, 1e-4); // easy ease = smoothstep
  near(K.valueAt(eased, 0.5), 50, 1e-6);
  near(K.speedAt(eased, 0.5), 150, 0.01);
  near(K.speedAt(eased, 0), 0, 0.5);
  const lin = { keys: [{ t: 0, v: [0, 0] }, { t: 2, v: [10, 20] }] };
  nearV(K.valueAt(lin, 1), [5, 10]);
  nearV(K.velocityAt(lin, 1), [5, 10], 1e-6);
  assert.equal(K.valueAt(lin, -5)[0], 0);
  assert.equal(K.valueAt(lin, 99)[1], 20);
  const hold = { keys: [{ t: 0, v: 1, interp: "hold" }, { t: 1, v: 5 }] };
  assert.equal(K.valueAt(hold, 0.99), 1);
  assert.equal(K.valueAt(hold, 1), 5);
  assert.equal(K.valueAt({ keys: [{ t: 0, v: "a" }, { t: 1, v: "b" }] }, 0.5), "a");
  // influence 100 % on both sides with speed 0 is steeper in the middle than easy ease
  const strong = { keys: [{ t: 0, v: 0, out: "bezier", easeOut: { speed: 0, influence: 1 } }, { t: 1, v: 100, in: "bezier", easeIn: { speed: 0, influence: 1 } }] };
  assert.ok(K.speedAt(strong, 0.5) > 150);
  near(K.valueAt(strong, 0.5), 50, 1e-6);
  // loops
  const p = { keys: [{ t: 0, v: 0 }, { t: 1, v: 10 }] };
  near(K.loopOut(p, 1.25, "cycle"), 2.5);
  near(K.loopOut(p, 1.25, "pingpong"), 7.5);
  near(K.loopOut(p, 2.25, "pingpong"), 2.5);
  near(K.loopOut(p, 1.25, "offset"), 12.5);
  near(K.loopOut(p, 2, "continue"), 20, 1e-3);
  near(K.loopIn(p, -0.25, "cycle"), 7.5);
  near(K.loopIn(p, -0.25, "offset"), -2.5);
  near(K.valueAt({ ...p, loopOut: { type: "cycle" } }, 3.5), 5);
  assert.equal(K.valueAt({ keys: [] }, 1), 0);
});

test("keys: spatial bezier path, graphs, pure editing", () => {
  const pos = { keys: [{ t: 0, v: [0, 0], outTan: [0, -50] }, { t: 1, v: [100, 0], inTan: [0, -50] }] };
  nearV(K.valueAt(pos, 0.5), [50, -37.5], 0.2); // symmetric arc: half the length = the curve's middle
  nearV(K.valueAt(pos, 1), [100, 0]);
  const g = K.valueGraph({ keys: [{ t: 0, v: [0, 0] }, { t: 1, v: [10, 20] }] }, 0, 1, 11);
  assert.equal(g.values.length, 2);
  near(g.values[1][5], 10);
  const sg = K.speedGraph({ keys: [{ t: 0, v: 0 }, { t: 1, v: 10 }] }, 0.1, 0.9, 5);
  sg.speed.forEach((s) => near(s, 10, 1e-6));
  let p = K.setKey(stat(3), 1, 10);
  assert.deepEqual(p.keys.map((k) => k.t), [1]);
  p = K.setKey(p, 0, 0);
  p = K.setKey(p, 1, 20);
  assert.deepEqual(p.keys.map((k) => [k.t, k.v]), [[0, 0], [1, 20]]);
  const moved = K.moveKeys(p, [1], 1);
  assert.deepEqual(moved.keys.map((k) => k.t), [0, 2]);
  assert.deepEqual(p.keys.map((k) => k.t), [0, 1]); // pure
  assert.deepEqual(K.removeKey(K.removeKey(p, 0), 1), { value: 20 });
});

test("expressions: engine hook used when present, falls back on error or bad type", () => {
  const prop = { value: 10, expr: "value*2" };
  assert.equal(K.valueAt(prop, 0), 10); // no engine
  const seen = [];
  K.setExpressionEngine({
    compile: (src) => src === "value*2" ? { ok: true, fn: (c) => { seen.push(c); return c.value * 2; } }
      : src === "bad type" ? { ok: true, fn: () => "x" } : { ok: false, error: "syntax" },
  });
  try {
    assert.equal(K.valueAt(prop, 0, { fps: 30 }), 20);
    assert.equal(seen[0].fps, 30);
    assert.equal(seen[0].time, 0);
    assert.equal(K.valueAt({ value: 10, expr: "(" }, 0), 10);
    assert.equal(K.valueAt({ value: 10, expr: "bad type" }, 0), 10);
    const l = C.newLayer("a", "null", { transform: { position: { value: [5, 5], expr: "value*2" } } });
    // the transform path passes a layer context through
    K.setExpressionEngine({ compile: () => ({ ok: true, fn: (c) => c.value.map((x) => x + c.index) }) });
    const w = X.worldMatrix(comp([l]), "a", 0);
    nearV([w[12], w[13]], [6, 6]);
  } finally { K.setExpressionEngine(undefined); }
});

test("transform: parenting world matrix, cycle guard, auto-orient", () => {
  const parent = C.newLayer("p", "null", { transform: { position: stat([100, 100]), rotation: stat(90) } });
  const child = C.newLayer("c", "solid", { parent: "p", transform: { position: stat([10, 0]), anchor: stat([5, 5]) } });
  const c = comp([child, parent]);
  const w = X.worldMatrix(c, "c", 0);
  nearV(X.apply(w, [5, 5]), [100, 110]); // anchor lands on the child's position, rotated by the parent
  const a = C.newLayer("a", "null", { parent: "b", transform: { position: stat([1, 0]) } });
  const b = C.newLayer("b", "null", { parent: "a", transform: { position: stat([0, 1]) } });
  const wa = X.worldMatrix(comp([a, b]), "a", 0);
  nearV([wa[12], wa[13]], [1, 1]);
  const orient = C.newLayer("o", "solid", { transform: { position: { keys: [{ t: 0, v: [0, 0] }, { t: 1, v: [0, 100] }] }, autoOrient: true } });
  const m = X.worldMatrix(comp([orient]), "o", 0.5);
  nearV([m[0], m[1]], [0, 1]); // heading down = 90°
});

test("transform: camera projection, depth sort, depth of field, lights", () => {
  near(X.fovFromZoom(X.zoomFromFov(50, 1920), 1920), 50);
  const c0 = comp([]);
  const v = X.cameraAt(c0, 0);
  nearV(Object.values(X.project(v, [960, 540, 0])).slice(0, 2), [960, 540]);
  const far = X.project(v, [1060, 540, v.zoom]);
  near(far.x, 1010);
  near(far.s, 0.5);
  assert.equal(X.project(v, [0, 0, -v.zoom - 10]), null);
  // a two-node camera looking at the comp center from the default spot equals the default camera
  const cam = C.newLayer("cam", "camera", { camera: { twoNode: true, poi: stat([960, 540, 0]) }, transform: { position: stat([960, 540, -v.zoom]) } });
  const v2 = X.cameraAt(comp([cam]), 0);
  nearV(Object.values(X.project(v2, [1060, 640, 0])).slice(0, 2), [1060, 640], 1e-6);
  // 3D layer placement: z = zoom halves the size
  const l3 = C.newLayer("l3", "solid", { threeD: true, transform: { position: stat([960, 540, v.zoom]) } });
  const pl = X.placeLayer(comp([l3]), "l3", 0);
  near(pl.m[0], 0.5);
  near(pl.m[4], 960);
  // depth sort: far first, 2D layers keep their stack position
  const near3 = C.newLayer("n", "solid", { threeD: true, transform: { position: stat([0, 0, -100]) } });
  const flat = C.newLayer("f", "solid");
  assert.deepEqual(X.renderOrder(comp([flat, near3, l3]), 0), ["l3", "n", "f"]);
  // DOF blur grows with the distance from the focus plane
  const dcam = C.newLayer("cam", "camera", { camera: { dof: true, focusDistance: stat(1000), aperture: stat(50) }, transform: { position: stat([960, 540, -1000]) } });
  const dv = X.cameraAt(comp([dcam]), 0);
  near(X.dofBlur(dv, 1000), 0);
  assert.ok(X.dofBlur(dv, 1500) > X.dofBlur(dv, 1200));
  assert.ok(X.dofBlur(dv, 500) > X.dofBlur(dv, 800));
  // lights
  const amb = C.newLayer("amb", "light", { light: { type: "ambient", intensity: stat(50), color: stat([1, 0.5, 0, 1]) } });
  nearV(X.lightingAt(comp([amb, l3]), "l3", 0), [0.5, 0.25, 0]);
  nearV(X.lightingAt(comp([amb, flat]), "f", 0), [1, 1, 1]);
  const pt = C.newLayer("pt", "light", { light: { type: "point" }, transform: { position: stat([960, 540, 0]) } });
  near(X.lightingAt(comp([pt, l3]), "l3", 0)[0], 1, 1e-9); // straight on
  const side = C.newLayer("pt", "light", { light: { type: "point" }, transform: { position: stat([960 + 1e6, 540, v.zoom]) } });
  near(X.lightingAt(comp([side, l3]), "l3", 0)[0], 0, 1e-6); // grazing
});

test("text: graphemes, layout, range selector values per char, glyph states", () => {
  assert.deepEqual(T.graphemes("Iğdır👩‍👩‍👧"), ["I", "ğ", "d", "ı", "r", "👩‍👩‍👧"]);
  const mono = (s, _f, size) => Array.from(s).length * size * 0.5;
  const lay = T.layoutText("ab cd ef", mono, { size: 10, box: { width: 20 } });
  assert.deepEqual([...new Set(lay.glyphs.map((g) => g.line))], [0, 1, 2]);
  assert.deepEqual(lay.glyphs.filter((g) => !g.space).map((g) => g.word), [0, 0, 1, 1, 2, 2]);
  const glyphs = T.layoutText("abcd", mono, { size: 10 }).glyphs;
  const vals = (sel) => Array.from(T.selectorValues(sel, glyphs, 0));
  assert.deepEqual(vals({ start: stat(0), end: stat(50) }), [1, 1, 0, 0]);
  assert.deepEqual(vals({ start: stat(0), end: stat(50), offset: stat(25) }), [0, 1, 1, 0]);
  assert.deepEqual(vals({ units: "index", start: stat(1), end: stat(2.5) }), [0, 1, 0.5, 0]);
  nearV(vals({ shape: "rampUp" }), [0.125, 0.375, 0.625, 0.875]);
  nearV(vals({ shape: "triangle" }), [0.25, 0.75, 0.75, 0.25]);
  nearV(vals({ shape: "rampDown", amount: stat(50) }), [0.4375, 0.3125, 0.1875, 0.0625]);
  const r = vals({ start: stat(0), end: stat(25), randomize: true, seed: 7 });
  assert.equal(r.reduce((a, b) => a + b, 0), 1);
  assert.deepEqual(vals({ start: stat(0), end: stat(25), randomize: true, seed: 7 }), r); // seeded
  const words = T.layoutText("ab cd", mono, { size: 10 }).glyphs;
  assert.deepEqual(Array.from(T.selectorValues({ basedOn: "words", start: stat(50), end: stat(100) }, words, 0)), [0, 0, 0, 1, 1]);
  const layer = C.newLayer("t", "text", {
    text: {
      text: stat("abcd"), size: 10,
      animators: [{ selectors: [{ start: stat(0), end: stat(50) }], props: { opacity: stat(0), position: stat([0, 20]), fill: stat([1, 0, 0, 1]), tracking: stat(100) } }],
    },
  });
  const st = T.glyphStates(layer, 0, mono);
  assert.deepEqual(st.map((g) => g.opacity), [0, 0, 1, 1]);
  assert.deepEqual(st.map((g) => g.y), [20, 20, 0, 0]);
  assert.deepEqual(st[0].color, [1, 0, 0, 1]);
  assert.deepEqual(st.map((g) => g.x), [0, 6, 12, 17]); // tracking 100/1000 em after each of the first two glyphs
});

test("shapes: trim paths by arc length, repeater copies, geometry", () => {
  const circle = S.ellipsePath(0, 0, 200, 200);
  near(S.pathLength(circle), 2 * Math.PI * 100, 0.2);
  const half = S.trimPaths([circle], 0, 50);
  near(S.pathLength(half[0]), Math.PI * 100, 0.2);
  near(S.pathLength(S.trimPaths([circle], 25, 75, 180)[0]), Math.PI * 100, 0.2); // wraps around the start
  const sq = S.rectPath(0, 0, 100, 100);
  near(S.pathLength(sq), 400, 1e-6);
  const ind = S.trimPaths([sq, sq], 0, 50, 0, "individual");
  assert.equal(ind.length, 1);
  near(S.pathLength(ind[0]), 400, 1e-6);
  assert.equal(S.trimPaths([sq], 30, 30).length, 0);
  const mid = S.alongPath([["M", 0, 0], ["L", 0, 100]], 0.5);
  nearV([mid.x, mid.y, mid.angle], [0, 50, 90]);
  assert.equal(S.starPath(0, 0, 5, 10, 5).length, 11);
  near(S.starPath(0, 0, 4, 10)[0][2], -10);
  const d = S.evalShapes([
    { type: "rect", size: stat([10, 10]) },
    { type: "fill", color: stat([1, 0, 0, 1]) },
    { type: "repeater", copies: stat(3), transform: { position: stat([10, 0]), startOpacity: 100, endOpacity: 0 } },
  ], 0);
  assert.equal(d.length, 3);
  assert.deepEqual(d.map((x) => x.m[4]), [0, 10, 20]); // copy 0 at the bottom, later copies above
  assert.deepEqual(d.map((x) => x.opacity), [1, 0.5, 0]);
  // a stroke listed above a fill draws on top of it; a group transform reaches its drawables
  const g = S.evalShapes([{ type: "group", transform: { position: stat([5, 5]) }, items: [
    { type: "ellipse", size: stat([4, 4]) }, { type: "stroke", color: stat([0, 0, 0, 1]), width: stat(2) }, { type: "fill", color: stat([1, 1, 1, 1]) },
  ] }], 0);
  assert.deepEqual(g.map((x) => x.paint.kind), ["fill", "stroke"]);
  assert.deepEqual(g[0].m, [1, 0, 0, 1, 5, 5]);
  const trimmed = S.evalShapes([{ type: "ellipse", size: stat([200, 200]) }, { type: "trim", end: stat(50) }, { type: "stroke", color: stat([0, 0, 0, 1]), width: stat(1) }], 0);
  near(S.pathLength(trimmed[0].path), Math.PI * 100, 0.2);
});

test("templates: applyFields, exposedFields, guards", () => {
  for (const t of P.builtinTemplates()) assert.ok(t.fields.every((f) => P.fieldValue(t.comp, f) !== undefined), t.id);
  const tpl = P.lowerThird();
  const next = P.applyFields(tpl, { name: "Zeynep", accent: [0, 1, 0], showTitle: false, title: 42, nope: 1 });
  const by = (c, id) => c.layers.find((l) => l.id === id);
  assert.deepEqual(by(next, "name").text.text, { value: "Zeynep" });
  assert.deepEqual(by(next, "bar").shapes[1].color, { value: [0, 1, 0, 1] });
  assert.equal(by(next, "title").enabled, false);
  assert.deepEqual(by(next, "title").text.text, by(tpl.comp, "title").text.text); // wrong type ignored
  assert.equal(by(tpl.comp, "name").text.text.value, "Ayşe Yılmaz"); // pure
  const ex = P.exposedFields({ ...tpl, comp: next });
  assert.equal(ex.find((f) => f.id === "name").value, "Zeynep");
  const cta = P.callToAction();
  assert.deepEqual(P.applyFields(cta, { opacity: 500 }).layers.find((l) => l.id === "button").opacity, { value: 100 });
  const evil = { ...tpl, fields: [{ id: "x", label: "x", kind: "text", target: { layer: "name", path: "__proto__.polluted" } }] };
  P.applyFields(evil, { x: "yes" });
  assert.equal({}.polluted, undefined);
  // keyed text keeps its timing
  const keyed = { ...tpl, comp: { ...tpl.comp, layers: tpl.comp.layers.map((l) => l.id === "name" ? { ...l, text: { ...l.text, text: { keys: [{ t: 0, v: "a" }, { t: 1, v: "b" }] } } } : l) } };
  assert.deepEqual(P.applyFields(keyed, { name: "Z" }).layers[0].text.text.keys.map((k) => [k.t, k.v]), [[0, "Z"], [1, "Z"]]);
});

const fakeCtx = () => {
  const log = [];
  const ctx = {
    log, globalAlpha: 1, globalCompositeOperation: "source-over", fillStyle: "", strokeStyle: "", lineWidth: 1, lineCap: "butt", lineJoin: "miter", miterLimit: 4, font: "",
    canvas: { id: "main" },
  };
  for (const m of ["setTransform", "save", "restore", "clearRect", "fillRect", "drawImage", "beginPath", "moveTo", "lineTo", "bezierCurveTo", "closePath", "fill", "stroke", "clip", "fillText", "setLineDash"])
    ctx[m] = (...a) => log.push([m, ...a, ...(m === "fillRect" || m === "fill" || m === "drawImage" || m === "fillText" ? [ctx.globalCompositeOperation, ctx.globalAlpha, ctx.fillStyle] : [])]);
  return ctx;
};

test("render: fake context records order, transforms, blend, skips, assets and hooks", () => {
  const bg = C.newLayer("bg", "solid", { solid: { color: stat([0, 0, 1, 1]), width: 100, height: 50 }, transform: { position: stat([10, 20]) } });
  const img = C.newLayer("img", "image", { source: "pic", blend: "multiply", opacity: stat(50) });
  const shp = C.newLayer("shp", "shape", { shapes: [{ type: "rect", size: stat([10, 10]) }, { type: "fill", color: stat([1, 0, 0, 1]) }] });
  const gone = C.newLayer("gone", "solid", { in: 5, out: 6, solid: { color: stat([1, 1, 1, 1]) } });
  const txt = C.newLayer("txt", "text", { text: { text: stat("hi"), size: 10 } });
  const adj = C.newLayer("adj", "adjustment", { effects: [{ id: "blur", params: {} }] });
  const c = comp([adj, txt, gone, shp, img, bg], { background: [0, 0, 0, 1] });
  const ctx = fakeCtx(), assets = [], fx = [];
  R.renderComp(c, 1, ctx, { assets: (id, t) => { assets.push([id, t]); return { img: id }; }, effects: (refs, canvas) => fx.push([refs[0].id, canvas.id]) });
  const draws = ctx.log.filter((e) => ["fillRect", "drawImage", "fill", "fillText"].includes(e[0]));
  assert.deepEqual(draws.map((e) => e[0]), ["fillRect", "fillRect", "drawImage", "fill", "fillText", "fillText"]);
  assert.equal(draws[1][7], "rgba(0,0,255,1)");
  const i = ctx.log.indexOf(draws[1]);
  assert.deepEqual(ctx.log[i - 1], ["setTransform", 1, 0, 0, 1, 10, 20]);
  assert.deepEqual(draws[2].slice(0, 4), ["drawImage", { img: "pic" }, 0, 0]);
  assert.equal(draws[2][4], "multiply");
  assert.equal(draws[2][5], 0.5);
  assert.deepEqual(assets, [["pic", 1]]);
  assert.ok(ctx.log.some((e) => e[0] === "bezierCurveTo" || e[0] === "lineTo"));
  assert.deepEqual(fx, [["blur", "main"]]);
  // solo: only the solo layer draws
  const ctx2 = fakeCtx();
  R.renderComp(comp([{ ...shp, solo: true }, bg]), 1, ctx2);
  assert.deepEqual(ctx2.log.filter((e) => e[0] === "fillRect" || e[0] === "fill").map((e) => e[0]), ["fill"]);
  // track matte through the offscreen factory: the matte layer is hidden, the matted layer composited once
  const offs = [];
  const factory = () => { const o = fakeCtx(); o.canvas = { id: `off${offs.length}` }; offs.push(o); return { ctx: o, canvas: o.canvas }; };
  const ctx3 = fakeCtx();
  R.renderComp(comp([{ ...shp, id: "m" }, { ...bg, trackMatte: { layer: "m", mode: "alpha-inverted" } }]), 1, ctx3, { canvas: factory });
  assert.equal(offs.length, 2);
  assert.ok(offs[0].log.some((e) => e[0] === "drawImage" && e[1].id === "off1" && e[4] === "destination-out"));
  assert.deepEqual(ctx3.log.filter((e) => e[0] === "drawImage").map((e) => e[1].id), ["off0"]);
  assert.equal(R.compositeOp("add"), "lighter");
  assert.equal(R.css([1, 0.5, 0, 0.25], [0.5, 1, 1]), "rgba(128,128,0,0.25)");
});
