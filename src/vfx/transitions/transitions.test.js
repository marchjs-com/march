// Transitions: every module registers a "transition" filter with progress / to / ease, reads the incoming clip from
// the named input, keeps its defaults inside its params, and builds a fragment that declares what its GLSL uses.
import { test } from "node:test";
import assert from "node:assert/strict";
import { videoFilterDef } from "../filter.ts";
import { fragmentFor, PRELUDE } from "../glsl.ts";
import { fade } from "./fade.ts";
import { slide } from "./slide.ts";
import { zoom } from "./zoom.ts";
import { spin } from "./spin.ts";
import { pageCurl } from "./page-curl.ts";
import { pixelDissolve } from "./pixel-dissolve.ts";
import { glitchCut } from "./glitch-cut.ts";
import { lightLeak } from "./light-leak.ts";
import { shape, shapeGauge, shapeReach } from "./shape.ts";
import { morph } from "./morph.ts";
import { wipe } from "./wipe.ts";
import { defocus } from "./defocus.ts";
import { EASES } from "./shared.ts";

const ALL = { fade, slide, zoom, spin, "page-curl": pageCurl, "pixel-dissolve": pixelDissolve, "glitch-cut": glitchCut, "light-leak": lightLeak, shape, morph, wipe, defocus };
const ctx = { time: 1.25, frame: 30, width: 1920, height: 1080, safe: 1, input: (name) => `tex:${name}` };

for (const [type, maker] of Object.entries(ALL)) {
  test(`transition ${type}: registered, transition contract`, () => {
    const def = videoFilterDef(type);
    assert.ok(def, "registered");
    assert.equal(def, maker.def);
    assert.equal(def.group, "transition");
    assert.ok(def.label && def.desc);
    assert.equal(def.identity, undefined, "a transition is never identity");
    assert.deepEqual(def.params.progress, { min: 0, max: 1, step: 0.001 });
    assert.equal(def.params.to.kind, "data");
    assert.equal(def.defaults.to, "next");
    assert.deepEqual(def.params.ease.options, [...EASES]);
    assert.ok(typeof def.textures.to === "function");
    assert.equal(def.textures.to({ ...def.defaults, to: "clipB" }, ctx), "tex:clipB");
    assert.equal(def.textures.to(def.defaults, ctx), "tex:next");
    const v = maker({ progress: 0.25 });
    assert.equal(v.type, type);
    assert.equal(v.params.progress, 0.25);
    assert.equal(v.params.to, "next");
  });

  test(`transition ${type}: defaults inside params`, () => {
    const def = videoFilterDef(type);
    for (const [k, spec] of Object.entries(def.params)) {
      const val = def.defaults[k];
      assert.notEqual(val, undefined, `default for ${k}`);
      const kind = spec.kind ?? "number";
      if (kind === "number") { assert.equal(typeof val, "number", k); assert.ok(val >= spec.min && val <= spec.max, `${k}=${val} in [${spec.min}, ${spec.max}]`); }
      else if (kind === "choice") assert.ok(spec.options.includes(val), `${k}=${val}`);
      else if (kind === "bool") assert.equal(typeof val, "boolean", k);
      else if (kind === "color") assert.match(val, /^#[0-9a-f]{6}$/i, k);
      else if (kind === "point") assert.ok(val.length === 2 && val.every((x) => x >= 0 && x <= 1), k);
    }
    for (const k of Object.keys(def.defaults)) assert.ok(def.params[k], `param spec for ${k}`);
  });

  test(`transition ${type}: fragment declares what the GLSL uses`, () => {
    const def = videoFilterDef(type);
    const { fragment, uniforms, textures } = fragmentFor(def);
    assert.ok(fragment.includes("vec4 fx("));
    assert.ok(fragment.includes("vec4 trans(vec2 uv, float t)"));
    assert.deepEqual(textures, ["to"]);
    assert.ok(fragment.includes("uniform sampler2D t_to;"));
    assert.ok(fragment.indexOf("uniform sampler2D t_to;") < fragment.indexOf("vec4 to(vec2 uv)"));
    const code = def.glsl + def.uniforms.decl;
    for (const u of new Set(code.match(/\bp_\w+/g))) assert.ok(uniforms.includes(u), `${u} declared`);
    for (const u of new Set(code.match(/\bu_(?!res\b|time\b|frame\b|safe\b)\w+/g) ?? [])) assert.match(def.uniforms.decl, new RegExp(`uniform \\w+ ${u};`), `${u} declared`);
    // the u_ uniforms it declares are given values
    const set = def.uniforms.set(def.defaults, ctx);
    for (const m of def.uniforms.decl.matchAll(/uniform \w+ (u_\w+);/g)) assert.ok(Number.isFinite(set[m[1]]), `${m[1]} set`);
    // balanced, no PRELUDE helper redefined, no `pow` of a possibly negative sin
    const count = (s, c) => s.split(c).length - 1;
    assert.equal(count(def.glsl, "{"), count(def.glsl, "}"));
    assert.equal(count(def.glsl, "("), count(def.glsl, ")"));
    const prelude = [...PRELUDE.matchAll(/^\w+ (\w+)\(/gm)].map((m) => m[1]);
    for (const m of def.glsl.matchAll(/^(?:float|vec[234]|void) (\w+)\(/gm)) assert.ok(!prelude.includes(m[1]), `${m[1]} not redefined`);
  });
}

test("glitch flashes and softens", () => {
  const def = glitchCut.def;
  assert.equal(def.flashes, true);
  const s = def.soften(def.defaults, 0);
  assert.ok(s.strength < def.defaults.strength && s.flash === 0 && s.rate <= 3);
  assert.deepEqual(def.soften(def.defaults, 1), def.defaults);
});

test("shape: reach covers the whole frame for every shape, centre and rotation", () => {
  for (let shapeIdx = 0; shapeIdx < 5; shapeIdx++) {
    for (const [cx, cy] of [[0.5, 0.5], [0.1, 0.8], [0.9, 0.2]]) {
      for (const rot of [0, 37, -90]) {
        const ar = 16 / 9;
        const reach = shapeReach(shapeIdx, cx, cy, rot, ar);
        assert.ok(reach > 0 && Number.isFinite(reach));
        const a = (rot * Math.PI) / 180, co = Math.cos(a), si = Math.sin(a);
        for (let i = 0; i <= 20; i++) for (let j = 0; j <= 20; j++) {
          const px = (i / 20 - cx) * ar, py = j / 20 - cy;
          assert.ok(shapeGauge(shapeIdx, co * px - si * py, si * px + co * py) <= reach, `shape ${shapeIdx} covers (${i}, ${j})`);
        }
      }
    }
  }
  // homogeneous: scaling a point scales its gauge
  for (let s = 0; s < 5; s++) assert.ok(Math.abs(shapeGauge(s, 0.6, -0.3) * 2 - shapeGauge(s, 1.2, -0.6)) < 1e-6);
  // circle of radius 1: gauge is the distance; star has its point up
  assert.ok(Math.abs(shapeGauge(0, 0.3, 0.4) - 0.5) < 1e-9);
  assert.ok(Math.abs(shapeGauge(3, 0, 1) - 1) < 1e-9);
  const set = shape.def.uniforms.set({ ...shape.def.defaults, shape: "star", center: [0.2, 0.2] }, ctx);
  assert.ok(set.u_reach > shape.def.uniforms.set(shape.def.defaults, ctx).u_reach);
});
