// Artistic, depth and palette filters (rotoscope, paper-cutout, outline, comic, stained-glass, rack-focus, photo-3d,
// mood-palette, brand-colors): registered, defaults within their ranges, identity, the fragment declares every p_ / x_
// uniform and t_ texture the GLSL reads; the depth hooks pass the picture through without a depth input; the comic
// balloons need no DOM; palettes are ordered dark → light in OKLab.
import { test } from "node:test";
import assert from "node:assert/strict";
import { inertFilter, videoFilterDef } from "../filter.ts";
import { fragmentFor } from "../glsl.ts";
import { oklab, paletteUniforms } from "../palette-kit.ts";
import { rotoscope } from "./rotoscope.ts";
import { paperCutout } from "./paper-cutout.ts";
import { outline } from "./outline.ts";
import { comic } from "./comic.ts";
import { stainedGlass } from "./stained-glass.ts";
import { rackFocus } from "./rack-focus.ts";
import { photo3d } from "./photo-3d.ts";
import { moodPalette, MOODS } from "./mood-palette.ts";
import { brandColors } from "./brand-colors.ts";

const all = {
  rotoscope, "paper-cutout": paperCutout, outline, comic, "stained-glass": stainedGlass, "rack-focus": rackFocus, "photo-3d": photo3d,
  "mood-palette": moodPalette, "brand-colors": brandColors,
};
const ctx = (inputs = {}) => ({ time: 0, frame: 0, width: 1280, height: 720, safe: 1, input: (n) => inputs[n] ?? null });

test("every filter is registered in its group and its maker fills the defaults", () => {
  const groups = { "rack-focus": "depth", "photo-3d": "depth", "mood-palette": "color", "brand-colors": "color" };
  for (const [type, make] of Object.entries(all)) {
    const def = videoFilterDef(type);
    assert.ok(def, type);
    assert.equal(make.def, def);
    assert.equal(def.group, groups[type] ?? "artistic", type);
    assert.ok(def.label && def.desc, type);
    const v = make({});
    assert.equal(v.type, type);
    assert.deepEqual(v.params, def.defaults);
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

test("every pass defines fx() and declares each p_ / x_ uniform and t_ texture it reads", () => {
  for (const type of Object.keys(all)) {
    const def = videoFilterDef(type);
    const passes = def.passes ?? [{ glsl: def.glsl }];
    passes.forEach((p, i) => {
      const src = fragmentFor(def, i);
      assert.match(src.fragment, /vec4 fx\(/, `${type} pass ${i}`);
      for (const u of new Set(p.glsl.match(/\bp_\w+/g) ?? [])) assert.ok(src.uniforms.includes(u), `${type} declares ${u}`);
      for (const u of new Set(p.glsl.match(/\bx_\w+/g) ?? [])) assert.match(def.uniforms?.decl ?? "", new RegExp(`\\b${u}\\b`), `${type} declares ${u}`);
      for (const t of new Set(p.glsl.match(/\bt_\w+/g) ?? [])) assert.ok(src.textures.includes(t.slice(2)), `${type} binds ${t}`);
      // GLSL ES: smoothstep needs edge0 < edge1 (reversed constant edges are undefined behaviour)
      for (const m of p.glsl.matchAll(/smoothstep\((-?[\d.]+), (-?[\d.]+),/g)) assert.ok(Number(m[1]) < Number(m[2]), `${type}: ${m[0]}`);
      assert.doesNotMatch(p.glsl.replace(/\/\/.*$/gm, ""), /\bflat\b/,`${type}: "flat" is a GLSL keyword`);
    });
  }
});

test("identity: the effect filters always change the picture; strength / aperture / amount 0 is a no-op", () => {
  for (const type of ["rotoscope", "paper-cutout", "outline", "comic", "stained-glass"]) assert.equal(inertFilter({ type, params: {} }), false, type);
  for (const type of ["rack-focus", "photo-3d", "mood-palette", "brand-colors"]) assert.equal(inertFilter({ type, params: {} }), false, type);
  assert.equal(inertFilter(moodPalette({ strength: 0 })), true);
  assert.equal(inertFilter(brandColors({ strength: 0 })), true);
  assert.equal(inertFilter(rackFocus({ aperture: 0 })), true);
  assert.equal(inertFilter(photo3d({ amount: 0 })), true);
});

test("depth hooks: the named input is bound, and without one the GLSL passes the picture through", () => {
  const map = { width: 4, height: 4 };
  for (const type of ["rack-focus", "photo-3d"]) {
    const def = videoFilterDef(type);
    assert.deepEqual(def.uniforms.set(def.defaults, ctx()), { x_hasdepth: 0 }, type);
    assert.deepEqual(def.uniforms.set(def.defaults, ctx({ depth: map })), { x_hasdepth: 1 }, type);
    assert.equal(def.textures.depth(def.defaults, ctx({ depth: map })), map);
    assert.equal(def.textures.depth({ ...def.defaults, depth: "z" }, ctx({ z: map })), map, `${type}: custom input name`);
    assert.equal(def.textures.depth(def.defaults, ctx()), null);
    const passes = def.passes ?? [{ glsl: def.glsl }];
    for (const p of passes) assert.match(p.glsl, /if \(!hasDepth\(\)\) return (src|orig)\(uv\);/, type);
    // the all-black check: several samples summed
    assert.ok((fragmentFor(def, 0).fragment.match(/depthAt\(vec2\(/g) ?? []).length >= 5, type);
  }
  assert.equal(rackFocus.def.passes.at(-1).glsl.includes("return orig(uv)"), true, "rack focus returns its input in the last pass");
});

test("comic: balloons need no DOM (no canvas in node → no texture), and the module imported without one", () => {
  const p = { ...comic.def.defaults, balloons: [{ text: "Hello!", at: [0.3, 0.2], tail: [0.4, 0.5] }] };
  assert.equal(typeof globalThis.document, "undefined");
  assert.equal(comic.def.textures.balloons(p, ctx()), null);
  assert.deepEqual(comic.def.uniforms.set(p, ctx()), { x_bal: 0 });
  assert.equal(comic.def.textures.balloons(comic.def.defaults, ctx()), null);
  assert.equal(comic.def.params.balloons.kind, "data");
  assert.ok(!fragmentFor(comic.def).uniforms.includes("p_balloons"));
});

test("outline: boil stops under reduced motion", () => {
  const p = outline({ boil: true }).params;
  assert.equal(outline.def.soften(p, 0).boil, false);
  assert.equal(outline.def.soften(p, 1).boil, true);
  assert.equal(outline.def.animated, true);
});

test("palettes: OKLab, ordered dark → light, padded to five", () => {
  assert.ok(Math.abs(oklab("#ffffff")[0] - 1) < 1e-3 && Math.abs(oklab("#000000")[0]) < 1e-6);
  assert.ok(oklab("#ff0000")[1] > 0.2, "red has a positive a");
  for (const [mood, cols] of Object.entries(MOODS)) {
    assert.ok(cols.length >= 3 && cols.length <= 5, mood);
    const u = moodPalette.def.uniforms.set(moodPalette({ mood }).params, ctx());
    assert.equal(u.x_pal.length, 15, mood);
    assert.equal(u.x_n, cols.length);
    for (let i = 1; i < 5; i++) assert.ok(u.x_pal[i * 3] >= u.x_pal[(i - 1) * 3], `${mood} sorted by lightness`);
  }
  assert.deepEqual(moodPalette.def.params.mood.options, ["calm", "warm", "moody", "vivid", "pastel", "noir", "sunset", "ocean", "forest", "neon"]);
  // brand colours: given in any order, sorted; `count` limits them; short lists padded with the lightest
  const u = brandColors.def.uniforms.set(brandColors({ color1: "#ffffff", color2: "#000000", color3: "#ff0000", count: 3 }).params, ctx());
  assert.equal(u.x_n, 3);
  assert.ok(Math.abs(u.x_pal[0]) < 1e-6 && Math.abs(u.x_pal[6] - 1) < 1e-3 && Math.abs(u.x_pal[12] - 1) < 1e-3);
  assert.equal(paletteUniforms([]).x_n, 2);
});
