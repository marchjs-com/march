// Weather filters (rain, snow, fog, lens-drops, condensation): registered, animated, each with depth and wind,
// defaults within their ranges, identity, every p_ uniform the GLSL reads declared, ASCII-only shader source, and the
// shared drop GLSL included where it is called.
import { test } from "node:test";
import assert from "node:assert/strict";
import { videoFilterDef } from "../filter.ts";
import { fragmentFor } from "../glsl.ts";
import { DROPS } from "../weather-kit.ts";
import { rain } from "./rain.ts";
import { snow } from "./snow.ts";
import { fog } from "./fog.ts";
import { lensDrops } from "./lens-drops.ts";
import { condensation } from "./condensation.ts";

const all = { rain, snow, fog, "lens-drops": lensDrops, condensation };

test("every weather filter is registered, animated, with depth and wind", () => {
  for (const [type, make] of Object.entries(all)) {
    const def = videoFilterDef(type);
    assert.ok(def, type);
    assert.equal(make.def, def);
    assert.equal(def.group, "weather", type);
    assert.equal(def.animated, true, type);
    assert.ok(!def.flashes, type);
    assert.deepEqual(make({}).params, def.defaults);
    assert.equal(def.params.depth.min, 0, type);
    assert.equal(def.params.depth.max, 1, type);
    assert.equal(def.params.wind.min, -1, type);
    assert.equal(def.params.wind.centered, true, type);
  }
});

test("defaults sit inside their param ranges / options; every default has a param", () => {
  for (const type of Object.keys(all)) {
    const def = videoFilterDef(type);
    for (const k of Object.keys(def.defaults)) assert.ok(def.params?.[k], `${type}.${k} has a param spec`);
    for (const [k, spec] of Object.entries(def.params ?? {})) {
      const v = def.defaults[k];
      assert.ok(v !== undefined, `${type}.${k} has a default`);
      if (spec.kind === "choice") assert.ok(spec.options.includes(v), `${type}.${k}`);
      else if (spec.kind === "color") assert.match(v, /^#[0-9a-f]{6}$/i);
      else if (spec.kind === "bool") assert.equal(typeof v, "boolean");
      else if (spec.kind === "point") assert.ok(v.length === 2 && v.every((x) => x >= 0 && x <= 1), `${type}.${k}`);
      else if (!spec.kind || spec.kind === "number") assert.ok(v >= spec.min && v <= spec.max, `${type}.${k}=${v} in [${spec.min}, ${spec.max}]`);
    }
  }
});

test("each pass's fragment defines fx(), declares every p_ uniform it reads, and is ASCII", () => {
  for (const type of Object.keys(all)) {
    const def = videoFilterDef(type);
    const passes = def.passes ?? [{ glsl: def.glsl }];
    passes.forEach((p, i) => {
      const src = fragmentFor(def, i);
      assert.match(src.fragment, /vec4 fx\(/, `${type} pass ${i}`);
      for (const u of new Set(p.glsl.match(/\bp_\w+/g) ?? [])) assert.ok(src.uniforms.includes(u), `${type} pass ${i} declares ${u}`);
      assert.match(p.glsl, /^[\x09\x0a\x0d\x20-\x7e]*$/, `${type} pass ${i}: GLSL is ASCII`);
      // the shared drop functions are included wherever they are called
      if (/\bwx(Static|Slide|Over)\(/.test(p.glsl.replace(DROPS, ""))) assert.ok(p.glsl.includes(DROPS), `${type} pass ${i} includes DROPS`);
    });
  }
  assert.match(DROPS, /vec3 wxStatic\(/);
  assert.match(DROPS, /vec3 wxSlide\(/);
});

test("identity: nothing to draw is skipped, the defaults are not", () => {
  const id = (m, p) => m.def.identity({ ...m.def.defaults, ...p });
  for (const m of Object.values(all)) assert.equal(id(m, {}), false, m.def.type);
  assert.equal(id(rain, { amount: 0, grade: 0 }), true);
  assert.equal(id(rain, { amount: 0, grade: 0, drops: true }), false);
  assert.equal(id(snow, { amount: 0, grade: 0 }), true);
  assert.equal(id(snow, { amount: 0 }), false);
  assert.equal(id(fog, { density: 0 }), true);
  assert.equal(id(lensDrops, { amount: 0 }), true);
  assert.equal(id(condensation, { frost: 0, droplets: 0 }), true);
  assert.equal(id(condensation, { frost: 0 }), false);
});

test("layered weather: depth drives a parallax of several layers", () => {
  for (const m of [rain, snow, fog, lensDrops]) {
    const g = m.def.glsl;
    assert.match(g, /for \(int i = 0; i < [3-5]; i\+\+\)/, m.def.type);
    assert.match(g, /mix\(0\.5, [^,]+, p_depth\)/, `${m.def.type}: depth 0 flattens the layers`);
    assert.match(g, /p_wind/, m.def.type);
  }
  assert.match(condensation.def.passes.at(-1).glsl, /p_position/);
  assert.equal(condensation.def.passes.at(-1).scale ?? 1, 1);
});
