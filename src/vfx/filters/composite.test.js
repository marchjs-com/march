// Compositing filters: chroma-key, luma-key, pip, split, blur-fill, background. Registration, param ranges, identity,
// generated shaders (every p_ / x_ / t_ name the GLSL reads is declared), and the per-frame uniforms they compute.
import { test } from "node:test";
import assert from "node:assert/strict";
import { videoFilterDef, inertFilter } from "../filter.ts";
import { fragmentFor } from "../glsl.ts";
import { chromaKey } from "./chroma-key.ts";
import { lumaKey } from "./luma-key.ts";
import { pip } from "./pip.ts";
import { split } from "./split.ts";
import { blurFill } from "./blur-fill.ts";
import { background } from "./background.ts";

const ALL = { "chroma-key": chromaKey, "luma-key": lumaKey, pip, split, "blur-fill": blurFill, background };

/** Checks shared by every filter module (overlay.test.js has the same). */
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

/** A filter context with the given named inputs. */
const ctxWith = (inputs = {}, o = {}) => ({ time: 0, frame: 0, width: 1280, height: 720, safe: 1, input: (n) => inputs[n] ?? null, ...o });
const frame = { width: 640, height: 360 };

test("every compositing filter registers, keeps its params in range and declares what its GLSL reads", () => {
  for (const [type, make] of Object.entries(ALL)) {
    const def = checkFilter(type, make);
    assert.equal(def.group, "composite");
    assert.equal(inertFilter(make()), false, `${type} defaults do something`);
  }
});

test("multi-pass blurs run at low resolution and end at full size", () => {
  for (const make of [chromaKey, lumaKey, blurFill, background]) {
    const ps = make.def.passes;
    assert.ok(ps.length >= 3);
    for (const p of ps.slice(0, -1)) assert.ok(p.scale > 0 && p.scale <= 0.5);
    assert.equal(ps.at(-1).scale ?? 1, 1);
    assert.ok(ps[0].glsl.includes("vec4 pre("), "the first pass reads pre()");
  }
});

test("keys: background input flag, identity of the luma key", () => {
  const set = chromaKey.def.uniforms.set;
  const p = { ...chromaKey.def.defaults };
  assert.deepEqual(set({ ...p, bg: "input" }, ctxWith({ background: frame })), { x_hasbg: 1 });
  assert.deepEqual(set({ ...p, bg: "input" }, ctxWith()), { x_hasbg: 0 });
  assert.deepEqual(set({ ...p, bg: "blur" }, ctxWith({ background: frame })), { x_hasbg: 0 });
  assert.deepEqual(set({ ...p, bg: "input", background: "set" }, ctxWith({ set: frame })), { x_hasbg: 1 });
  assert.equal(chromaKey.def.textures.background({ ...p, bg: "input" }, ctxWith({ background: frame })), frame);
  assert.equal(chromaKey.def.textures.background({ ...p, bg: "color" }, ctxWith({ background: frame })), null);
  assert.equal(inertFilter(lumaKey({ low: 0, high: 1 })), true);
  assert.equal(inertFilter(lumaKey({ low: 0, high: 1, invert: true })), false);
  assert.equal(inertFilter(lumaKey({ low: 0.2 })), false);
});

test("pip, split, blur-fill and background read their named inputs", () => {
  assert.deepEqual(pip.def.uniforms.set(pip.def.defaults, ctxWith({ pip: frame })), { x_has: 1 });
  assert.deepEqual(pip.def.uniforms.set({ ...pip.def.defaults, input: "cam" }, ctxWith({ pip: frame })), { x_has: 0 });
  assert.equal(pip.def.textures.pip({ ...pip.def.defaults, input: "cam" }, ctxWith({ cam: frame })), frame);

  assert.deepEqual(split.def.uniforms.set(split.def.defaults, ctxWith({ b: frame, d: frame })), { x_has: [1, 0, 1] });
  assert.equal(split.def.textures.c(split.def.defaults, ctxWith({ c: frame })), frame);

  const bf = blurFill.def.uniforms.set;
  assert.deepEqual(bf(blurFill.def.defaults, ctxWith()), { x_has: 0, x_aspect: 9 / 16 });
  assert.deepEqual(bf({ ...blurFill.def.defaults, aspect: "4:5", source: "clip" }, ctxWith({ clip: frame })), { x_has: 1, x_aspect: 0.8 });
  assert.equal(blurFill.def.textures.source(blurFill.def.defaults, ctxWith({ clip: frame })), null);

  const bg = background.def.uniforms.set;
  assert.deepEqual(bg(background.def.defaults, ctxWith()), { x_has: 0, x_hasimg: 0 }, "no mask: unchanged");
  assert.deepEqual(bg(background.def.defaults, ctxWith({ mask: frame })), { x_has: 1, x_hasimg: 0 });
  assert.deepEqual(bg({ ...background.def.defaults, mode: "replace" }, ctxWith({ mask: frame, image: frame })), { x_has: 1, x_hasimg: 1 });
  assert.equal(inertFilter(background({ amount: 0 })), true);
  // the shader returns its input untouched without a mask
  assert.match(background.def.passes.at(-1).glsl, /if \(x_has < 0\.5\) return c;/);
});

test("split: every layout is a choice the shader maps", () => {
  const layouts = split.def.params.layout.options;
  assert.deepEqual([...layouts], ["2", "3", "4", "2x2", "3x3"]);
  for (const layout of layouts) assert.equal(split({ layout }).params.layout, layout);
});
