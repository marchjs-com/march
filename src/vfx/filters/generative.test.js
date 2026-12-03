// Generative filters (flow-field, reaction-diffusion, fractal, voronoi, noise-texture) and the looks hologram,
// projection, anaglyph: registered, defaults within their ranges, identity, the fragment declares every p_ uniform the
// GLSL reads; the generators' shared controls (blend, opacity, palette, audio inputs that do nothing at 0); the
// simulations keep their state in the state buffer with a cheap pass budget; hologram's flashes are softened;
// anaglyph finds its depth map.
import { test } from "node:test";
import assert from "node:assert/strict";
import { videoFilterDef } from "../filter.ts";
import { fragmentFor } from "../glsl.ts";
import { BLENDS, REACT_KEYS } from "../generative-kit.ts";
import { flowField } from "./flow-field.ts";
import { reactionDiffusion, RD_PRESETS, STEPS } from "./reaction-diffusion.ts";
import { fractal } from "./fractal.ts";
import { voronoi } from "./voronoi.ts";
import { noiseTexture } from "./noise-texture.ts";
import { hologram } from "./hologram.ts";
import { projection } from "./projection.ts";
import { anaglyph, depthSource } from "./anaglyph.ts";

const generators = { "flow-field": flowField, "reaction-diffusion": reactionDiffusion, fractal, voronoi, "noise-texture": noiseTexture };
const all = { ...generators, hologram, projection, anaglyph };
const glslOf = (def) => (def.passes ?? [{ glsl: def.glsl }]).map((p) => p.glsl).join("\n");

test("every filter is registered and its maker fills the defaults", () => {
  for (const [type, make] of Object.entries(all)) {
    const def = videoFilterDef(type);
    assert.ok(def, type);
    assert.equal(make.def, def);
    const v = make({});
    assert.equal(v.type, type);
    assert.deepEqual(v.params, def.defaults);
    assert.equal(typeof def.label, "string");
    assert.ok(def.desc, type);
  }
});

test("defaults sit inside their param ranges / options", () => {
  for (const type of Object.keys(all)) {
    const def = videoFilterDef(type);
    for (const [k, spec] of Object.entries(def.params ?? {})) {
      const v = def.defaults[k];
      assert.ok(v !== undefined, `${type}.${k} has a default`);
      if (spec.kind === "choice") assert.ok(spec.options.includes(v), `${type}.${k}`);
      else if (spec.kind === "color") assert.match(v, /^#[0-9a-f]{6}$/i);
      else if (spec.kind === "bool") assert.equal(typeof v, "boolean");
      else if (!spec.kind || spec.kind === "number") assert.ok(v >= spec.min && v <= spec.max, `${type}.${k}=${v} in [${spec.min}, ${spec.max}]`);
    }
  }
});

test("the fragment of every pass declares every p_ uniform the GLSL reads and defines fx()", () => {
  for (const type of Object.keys(all)) {
    const def = videoFilterDef(type);
    const passes = def.passes ?? [{ glsl: def.glsl }];
    passes.forEach((p, i) => {
      const src = fragmentFor(def, i);
      assert.match(src.fragment, /vec4 fx\(vec2 uv\)/, type);
      for (const u of new Set(p.glsl.match(/\bp_\w+/g) ?? [])) assert.ok(src.uniforms.includes(u), `${type}[${i}] declares ${u}`);
      for (const t of new Set(p.glsl.match(/\bt_\w+/g) ?? [])) assert.ok(src.textures.includes(t.slice(2)), `${type} texture ${t}`);
      for (const u of new Set(p.glsl.match(/\bu_hasDepth\b/g) ?? [])) assert.match(def.uniforms?.decl ?? "", new RegExp(`uniform float ${u};`));
      // GLSL ES 3.00 has no implicit int → float: no bare integer literal next to a float operator in our code
      assert.doesNotMatch(p.glsl, /\bfloat\s+\w+\s*=\s*-?\d+\s*[;,]/, `${type}: int literal assigned to a float`);
    });
  }
});

test("generators: blend (replace/screen/overlay/multiply), opacity, a 3-colour palette, audio inputs at 0, animated", () => {
  for (const [type, make] of Object.entries(generators)) {
    const def = make.def;
    assert.equal(def.group, "generative", type);
    assert.equal(def.animated, true, type);
    assert.deepEqual([...def.params.blend.options], [...BLENDS], type);
    assert.equal(def.params.opacity.min, 0); assert.equal(def.params.opacity.max, 1);
    for (const c of ["colorA", "colorB", "colorC"]) assert.equal(def.params[c].kind, "color", `${type}.${c}`);
    const glsl = glslOf(def);
    assert.match(glsl, /gBlend\(/, `${type} blends its layer`);
    for (const k of REACT_KEYS) {
      assert.equal(def.defaults[k], 0, `${type}.${k} defaults to 0`);
      assert.equal(def.params[k].min, 0); assert.equal(def.params[k].max, 1);
      const uses = glsl.match(new RegExp(`.{0,3}\\bp_${k}\\b.{0,6}`, "g")) ?? [];
      assert.ok(uses.length > 0, `${type} reacts to ${k}`);
      // nothing extra at 0: every use scales something (p_x * …) or is guarded (p_x > 0.0)
      for (const u of uses) assert.match(u, new RegExp(`p_${k} (\\*|> 0\\.0)|\\* p_${k}`), `${type}: "${u}"`);
    }
  }
});

test("identity: opacity 0 skips a generator; hologram at zero; defaults are live", () => {
  for (const make of Object.values(generators)) {
    assert.equal(make.def.identity({ ...make.def.defaults, opacity: 0 }), true, make.def.type);
    assert.equal(make.def.identity({ ...make.def.defaults }), false, make.def.type);
  }
  assert.equal(hologram.def.identity({ ...hologram.def.defaults, tint: 0, edges: 0, scanlines: 0, aberration: 0, flicker: 0, glitch: 0 }), true);
  assert.equal(hologram.def.identity({ ...hologram.def.defaults }), false);
  assert.equal(projection.def.identity, undefined);
});

test("simulations keep their state in the state buffer, with a small pass budget", () => {
  const ff = flowField.def, rd = reactionDiffusion.def;
  for (const d of [ff, rd]) {
    assert.ok(d.state, d.type);
    assert.ok(!d.feedback, `${d.type}: no feedback packing`);
    assert.equal(d.passes.at(-1).target, undefined, `${d.type}: the last pass draws the picture`);
    assert.match(d.passes.at(-1).glsl, /state\(uv\)/, `${d.type} draws from its state`);
    for (const p of d.passes.slice(0, -1)) assert.equal(p.target, "state", d.type);
    // every loop has a small constant bound
    for (const p of d.passes) for (const m of p.glsl.matchAll(/for \(int \w+ = [^;]+; \w+ <=? (-?\d+)/g)) assert.ok(Number(m[1]) <= 8, `${d.type}: loop bound ${m[1]}`);
  }
  assert.equal(ff.passes.length, 2);
  assert.match(ff.passes[0].glsl, /state\(prev\)/, "flow-field advects its density");
  assert.ok(STEPS <= 4);
  assert.equal(rd.passes.length, STEPS + 1);
  assert.ok(rd.state.scale <= 0.5);
  assert.match(rd.passes[0].glsl, /texelFetch\(u_state/);
  assert.match(rd.passes[0].glsl, /vec4\(clamp\(U, 0\.0, 1\.0\), clamp\(V, 0\.0, 1\.0\), 0\.0, 1\.0\)/, "U, V in r, g");
  for (const g of Object.values(generators)) assert.doesNotMatch((g.def.passes ?? [g.def]).map((p) => p.glsl).join(""), /u_back|gPack|gStateAt/, g.def.type);
  assert.match(fractal.def.glsl, /i < 128;/, "fractal iterations capped");
  assert.deepEqual(rd.params.preset.options, ["coral", "mitosis", "maze", "spots"]);
  for (const [f, k] of Object.values(RD_PRESETS)) assert.ok(f > 0.01 && f < 0.07 && k > 0.04 && k < 0.07);
  assert.deepEqual(rd.params.seed.options, ["noise", "input"]);
});

test("hologram can flash: soften() keeps it under 3 Hz and lowers the flicker and slices", () => {
  const def = hologram.def;
  assert.equal(def.flashes, true);
  const p = { ...def.defaults, speed: def.params.speed.max, flicker: 1, glitch: 1 };
  assert.ok(p.speed > 3);
  assert.deepEqual(def.soften(p, 1), p);
  for (const s of [0.75, 0.25, 0]) {
    const q = def.soften(p, s);
    assert.ok(q.speed < 3, `s=${s}`);
    assert.ok(q.flicker + q.glitch < p.flicker + p.glitch, `s=${s}`);
  }
  for (const d of [projection.def, anaglyph.def, ...Object.values(generators).map((m) => m.def)]) assert.ok(!d.flashes, d.type);
});

test("anaglyph: the depth map from a hook, a source, an input name or the 'depth' input; else a fixed offset", () => {
  const img = { width: 4, height: 4 }, other = { width: 2, height: 2 };
  const ctx = { time: 0, frame: 0, width: 4, height: 4, safe: 1, input: (n) => (n === "depth" ? img : n === "zbuf" ? other : null) };
  const none = { ...ctx, input: () => null };
  assert.equal(depthSource("", ctx), img);
  assert.equal(depthSource("zbuf", ctx), other);
  assert.equal(depthSource(other, none), other);
  assert.equal(depthSource(() => other, none), other);
  assert.equal(depthSource(undefined, none), null);
  assert.equal(anaglyph.def.textures.depth({ depth: "" }, ctx), img);
  assert.equal(anaglyph.def.uniforms.set({ depth: "" }, ctx).u_hasDepth, 1);
  assert.equal(anaglyph.def.uniforms.set({ depth: "" }, none).u_hasDepth, 0);
  assert.deepEqual(anaglyph.def.params.mode.options, ["optimized", "half-color", "gray"]);
  assert.match(anaglyph.def.glsl, /u_hasDepth > 0\.5 \? texture\(t_depth, uv\)\.r : 0\.75/);
});
