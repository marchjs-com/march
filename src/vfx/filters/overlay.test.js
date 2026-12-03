// Overlay filters (text, logo, watermark, lower-third, captions) and camera aids (mirror, grid-guide, focus-peaking,
// zebra): registration, param ranges, identity, generated shaders, and the canvas layers the overlays draw (a fake 2D
// canvas stands in for the browser's in node).
import { test } from "node:test";
import assert from "node:assert/strict";
import { videoFilterDef, inertFilter } from "../filter.ts";
import { fragmentFor } from "../glsl.ts";
import { placeIn, wrap } from "../overlay-kit.ts";
import { text } from "./text.ts";
import { logo } from "./logo.ts";
import { watermark } from "./watermark.ts";
import { lowerThird, lowerThirdProgress } from "./lower-third.ts";
import { captions, captionAt } from "./captions.ts";
import { mirror } from "./mirror.ts";
import { gridGuide } from "./grid-guide.ts";
import { focusPeaking } from "./focus-peaking.ts";
import { zebra } from "./zebra.ts";

const OVERLAYS = { text, logo, watermark, "lower-third": lowerThird, captions };
const AIDS = { mirror, "grid-guide": gridGuide, "focus-peaking": focusPeaking, zebra };

function checkFilter(type, make) {
  const def = videoFilterDef(type);
  assert.ok(def, `${type} registered`);
  assert.equal(def, make.def);
  assert.equal(make().type, type);
  assert.ok(def.label && def.group && def.desc, `${type} label / group / desc`);
  for (const [k, spec] of Object.entries(def.params ?? {})) {
    const v = def.defaults[k];
    assert.ok(k in def.defaults, `${type}.${k} has a default`);
    if (!spec.kind || spec.kind === "number") assert.ok(typeof v === "number" && v >= spec.min && v <= spec.max, `${type}.${k}=${v} in [${spec.min}, ${spec.max}]`);
    if (spec.kind === "choice") assert.ok(spec.options.includes(v), `${type}.${k}=${v} is an option`);
    if (spec.kind === "color") assert.match(v, /^#[0-9a-f]{6}$/i);
    if (spec.kind === "bool") assert.equal(typeof v, "boolean");
    if (spec.kind === "point") assert.ok(Array.isArray(v) && v.length === 2 && v.every((x) => x >= 0 && x <= 1));
    if (spec.labels) assert.equal(spec.labels.length, spec.options.length);
  }
  const passes = def.passes ?? [{ glsl: def.glsl }];
  const decl = def.uniforms?.decl ?? "";
  for (let i = 0; i < passes.length; i++) {
    const glsl = passes[i].glsl;
    const src = fragmentFor(def, i);
    assert.ok(src.fragment.includes("vec4 fx("), `${type} pass ${i} defines fx`);
    assert.ok(/^[\x09\x0a\x0d\x20-\x7e]*$/.test(glsl), `${type} pass ${i} GLSL is ASCII`);
    for (const n of new Set(glsl.match(/\bp_\w+/g) ?? [])) assert.ok(src.uniforms.includes(n), `${type} pass ${i}: ${n} declared`);
    for (const n of new Set(glsl.match(/\bx_\w+/g) ?? [])) assert.ok(new RegExp(`\\b${n}\\b`).test(decl), `${type} pass ${i}: ${n} in uniforms.decl`);
    for (const n of new Set(glsl.match(/\bt_\w+/g) ?? [])) assert.ok(src.textures.includes(n.slice(2)), `${type} pass ${i}: ${n} is a texture`);
    const body = src.fragment;
    assert.equal((body.match(/\{/g) ?? []).length, (body.match(/\}/g) ?? []).length, `${type} pass ${i} braces balance`);
    assert.equal((body.match(/\(/g) ?? []).length, (body.match(/\)/g) ?? []).length, `${type} pass ${i} parens balance`);
  }
  return def;
}
const ctxWith = (inputs = {}, o = {}) => ({ time: 0, frame: 0, width: 1280, height: 720, safe: 1, input: (n) => inputs[n] ?? null, ...o });
const inside = (r) => r.length === 4 && r.every((x) => x >= 0 && x <= 1) && r[0] < r[2] && r[1] < r[3];

// a fake 2D canvas: text is 0.5 em wide per character
const drawn = [];
class FakeCanvas {
  constructor(w, h) { this.width = w; this.height = h; }
  getContext() {
    const g = {
      canvas: this, font: "10px sans-serif",
      measureText(t) { const px = Number(/([\d.]+)px/.exec(g.font)?.[1] ?? 10); return { width: t.length * px * 0.5 }; },
      fillText(t) { drawn.push(t); }, strokeText() {}, fillRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, arcTo() {}, closePath() {}, fill() {}, stroke() {},
    };
    return g;
  }
}

test("every overlay and camera aid registers, keeps its params in range and declares what its GLSL reads", () => {
  for (const [type, make] of Object.entries({ ...OVERLAYS, ...AIDS })) {
    const def = checkFilter(type, make);
    assert.equal(def.group, type in AIDS ? "camera" : "composite");
  }
  for (const make of [text, logo, watermark, lowerThird, mirror, gridGuide, focusPeaking, zebra]) assert.equal(inertFilter(make()), false, make.def.type);
  assert.equal(inertFilter(captions()), true, "no cues: nothing to do");
  assert.equal(inertFilter(captions({ cues: [{ start: 0, end: 1, text: "Hi" }] })), false);
  assert.equal(inertFilter(text({ text: "" })), true);
  assert.equal(inertFilter(mirror({ horizontal: false })), true);
  assert.equal(inertFilter(gridGuide({ opacity: 0 })), true);
  assert.equal(inertFilter(watermark({ text: "" })), true);
  assert.equal(lowerThird.def.animated, true);
  assert.equal(zebra.def.animated, true);
});

test("overlay modules load and run without a canvas: the layer is off", () => {
  assert.equal(globalThis.OffscreenCanvas, undefined);
  const u = text.def.uniforms.set(text.def.defaults, ctxWith());
  assert.equal(u.x_on, 0);
  assert.equal(text.def.textures.text(text.def.defaults, ctxWith()), null);
  assert.equal(captions.def.uniforms.set({ ...captions.def.defaults, cues: [{ start: 0, end: 2, text: "x" }] }, ctxWith()).x_on, 0);
});

test("text draws once per value on a canvas placed inside the frame", () => {
  globalThis.OffscreenCanvas = FakeCanvas;
  const ctx = ctxWith();
  const p = { ...text.def.defaults, text: "Hello world", pill: true };
  const u = text.def.uniforms.set(p, ctx);
  assert.equal(u.x_on, 1);
  assert.ok(inside(u.x_rect), `rect ${u.x_rect}`);
  const c1 = text.def.textures.text(p, ctx);
  assert.ok(c1 instanceof FakeCanvas);
  assert.equal(text.def.textures.text({ ...p }, ctx), c1, "cached per value");
  assert.notEqual(text.def.textures.text({ ...p, text: "Other" }, ctx), c1);
  assert.ok(drawn.includes("Hello world"));
  // the box is centred at [0.5, 0.5]
  const [x0, y0, x1, y1] = u.x_rect;
  assert.ok(Math.abs((x0 + x1) / 2 - 0.5) < 1e-9 && Math.abs((y0 + y1) / 2 - 0.5) < 1e-9);
  // a bottom-left point keeps the box inside the margin
  const bl = text.def.uniforms.set({ ...p, position: [0, 1] }, ctx).x_rect;
  assert.ok(bl[0] > 0 && bl[1] > 0 && inside(bl));
});

test("placeIn and wrap", () => {
  const near = (a, b) => assert.ok(a.every((x, i) => Math.abs(x - b[i]) < 1e-9), `${a} ≈ ${b}`);
  near(placeIn(100, 100, 20, 10, [0, 0], 0), [0, 0.9, 0.2, 1]);
  near(placeIn(100, 100, 20, 10, [1, 1], 0), [0.8, 0, 1, 0.1]);
  const wide = placeIn(100, 100, 200, 10, [0, 0], 0);
  assert.equal((wide[0] + wide[2]) / 2, 0.5, "a box wider than the frame is centred");
  const g = new FakeCanvas(1, 1).getContext();
  g.font = "10px x";
  assert.deepEqual(wrap(g, "aa bb cc\ndd", 26), ["aa bb", "cc", "dd"]);
});

test("logo: from a named input or a bitmap, sized by width with its aspect", () => {
  const bmp = { width: 200, height: 100 };
  const ctx = ctxWith({ logo: bmp });
  const u = logo.def.uniforms.set(logo.def.defaults, ctx);
  assert.equal(u.x_on, 1);
  const [x0, y0, x1, y1] = u.x_rect;
  assert.ok(Math.abs((x1 - x0) * 1280 - 0.12 * 1280) < 1e-6);
  assert.ok(Math.abs((y1 - y0) * 720 - 0.12 * 1280 * 0.5) < 1e-6);
  assert.ok(x1 > 0.9 && y1 > 0.9, "top right by default");
  assert.equal(logo.def.textures.image(logo.def.defaults, ctx), bmp);
  assert.equal(logo.def.uniforms.set(logo.def.defaults, ctxWith()).x_on, 0);
  assert.equal(logo.def.textures.image({ ...logo.def.defaults, image: "", bitmap: bmp }, ctxWith()), bmp);
});

test("watermark: text tile, image tile, corner", () => {
  const ctx = ctxWith();
  const u = watermark.def.uniforms.set(watermark.def.defaults, ctx);
  assert.equal(u.x_on, 1);
  assert.ok(u.x_tile[0] > 0 && u.x_tile[1] > 0);
  const img = { width: 300, height: 100 };
  const ui = watermark.def.uniforms.set({ ...watermark.def.defaults, mode: "corner", corner: "top-left", image: "wm" }, ctxWith({ wm: img }));
  assert.ok(Math.abs(ui.x_tile[0] / ui.x_tile[1] - 3) < 1e-9);
  assert.ok(ui.x_rect[0] < 0.1 && ui.x_rect[3] > 0.9, "top left");
  assert.equal(watermark.def.textures.tile({ ...watermark.def.defaults, image: "wm" }, ctxWith({ wm: img })), img);
});

test("lower third: progress from in / out times or the progress param; title follows the name", () => {
  const p = lowerThird.def.defaults;
  assert.equal(lowerThirdProgress(p, 0), 0);
  assert.equal(lowerThirdProgress(p, p.inAt + p.duration / 2), 0.5);
  assert.equal(lowerThirdProgress(p, 3), 1);
  assert.ok(Math.abs(lowerThirdProgress(p, p.outAt + p.duration / 2) - 0.5) < 1e-9);
  assert.equal(lowerThirdProgress(p, p.outAt + p.duration + 1), 0);
  assert.equal(lowerThirdProgress({ ...p, outAt: 0 }, 100), 1, "out ≤ in: stays");
  assert.equal(lowerThirdProgress({ ...p, timing: "progress", progress: 0.3 }, 0), 0.3);
  for (const style of ["bar", "glass", "underline"]) {
    const u = lowerThird.def.uniforms.set({ ...p, style }, ctxWith({}, { time: 3 }));
    assert.equal(u.x_on, 1);
    assert.equal(u.x_k, 1);
    assert.ok(inside(u.x_rect));
    assert.ok(u.x_split > 0 && u.x_split < 1, `${style} split ${u.x_split}`);
  }
  assert.ok(drawn.includes(p.name) && drawn.includes(p.title));
});

test("captions: the cue at the media time, wrapped, at the bottom or top", () => {
  const cues = [{ start: 0, end: 2, text: "First <b>line</b>" }, { start: 2, end: 4, text: "A much longer caption that will need to wrap onto two lines at this size" }, { start: 3, end: 5, text: "Overlap" }];
  assert.equal(captionAt(cues, 1), "First line");
  assert.equal(captionAt(cues, 2), "A much longer caption that will need to wrap onto two lines at this size");
  assert.equal(captionAt(cues, 3.5), "A much longer caption that will need to wrap onto two lines at this size\nOverlap");
  assert.equal(captionAt(cues, 9), "");
  assert.equal(captionAt(undefined, 1), "");
  const p = { ...captions.def.defaults, cues, size: 6 };
  const off = captions.def.uniforms.set(p, ctxWith({}, { time: 9 }));
  assert.equal(off.x_on, 0);
  const u = captions.def.uniforms.set(p, ctxWith({}, { time: 1 }));
  assert.equal(u.x_on, 1);
  assert.ok(u.x_rect[1] > 0 && u.x_rect[1] < 0.2, "bottom");
  assert.ok(Math.abs((u.x_rect[0] + u.x_rect[2]) / 2 - 0.5) < 1e-9, "centred");
  const top = captions.def.uniforms.set({ ...p, position: "top" }, ctxWith({}, { time: 1 }));
  assert.ok(top.x_rect[3] > 0.8, "top");
  const c1 = captions.def.textures.captions(p, ctxWith({}, { time: 1 }));
  const c2 = captions.def.textures.captions(p, ctxWith({}, { time: 2.5 }));
  assert.notEqual(c1, c2, "a new cue draws a new layer");
  assert.equal(captions.def.textures.captions(p, ctxWith({}, { time: 1.5 })), c1, "same cue: same layer");
  assert.ok(c2.height > c1.height, "the long cue wraps to more lines");
  delete globalThis.OffscreenCanvas;
});
