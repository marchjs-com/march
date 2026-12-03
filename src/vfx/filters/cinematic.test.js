// Cinematic filters (letterbox, anamorphic-flare, lens-flare, bokeh, film-edge, cinema-24, god-rays, neon-glow,
// day-night): registered, defaults within their ranges, identity, the fragment declares every p_ uniform the GLSL reads,
// ASCII-only shader source, and cinema-24's temporal wiring (feedback + history, shutter weights).
import { test } from "node:test";
import assert from "node:assert/strict";
import { videoFilterDef } from "../filter.ts";
import { fragmentFor } from "../glsl.ts";
import { letterbox } from "./letterbox.ts";
import { anamorphicFlare } from "./anamorphic-flare.ts";
import { lensFlare } from "./lens-flare.ts";
import { bokeh } from "./bokeh.ts";
import { filmEdge } from "./film-edge.ts";
import { cinema24, shutterWeights } from "./cinema-24.ts";
import { godRays } from "./god-rays.ts";
import { neonGlow } from "./neon-glow.ts";
import { dayNight } from "./day-night.ts";

const all = { letterbox, "anamorphic-flare": anamorphicFlare, "lens-flare": lensFlare, bokeh, "film-edge": filmEdge,
  "cinema-24": cinema24, "god-rays": godRays, "neon-glow": neonGlow, "day-night": dayNight };

test("every cinematic filter is registered in its group and its maker fills the defaults", () => {
  for (const [type, make] of Object.entries(all)) {
    const def = videoFilterDef(type);
    assert.ok(def, type);
    assert.equal(make.def, def);
    assert.equal(def.group, "cinematic", type);
    assert.ok(def.label && def.desc, type);
    const v = make({});
    assert.equal(v.type, type);
    assert.deepEqual(v.params, def.defaults);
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
      // extra uniforms the GLSL reads come with their declaration
      for (const u of new Set(p.glsl.match(/\b(u_new|x_\w+)\b/g) ?? [])) assert.match(def.uniforms?.decl ?? "", new RegExp(`\\b${u};`), `${type} ${u}`);
      assert.match(p.glsl, /^[\x09\x0a\x0d\x20-\x7e]*$/, `${type} pass ${i}: GLSL is ASCII`);
    });
  }
});

test("identity: neutral settings are skipped, the defaults are not", () => {
  const id = (m, p) => (m.def.identity ? m.def.identity({ ...m.def.defaults, ...p }) : false);
  for (const m of Object.values(all)) assert.equal(id(m, {}), false, m.def.type);
  assert.equal(id(letterbox, { progress: 0 }), true);
  assert.equal(id(letterbox, { opacity: 0 }), true);
  assert.equal(id(letterbox, { progress: 0.5 }), false);
  for (const m of [anamorphicFlare, lensFlare, bokeh, godRays]) assert.equal(id(m, { intensity: 0 }), true, m.def.type);
  assert.equal(id(dayNight, { time: 0 }), true);
  assert.equal(id(dayNight, { time: 0.4 }), false);
});

test("multi-pass filters work at reduced size before their full-size last pass", () => {
  for (const m of [anamorphicFlare, lensFlare, bokeh, godRays, neonGlow, dayNight]) {
    const ps = m.def.passes;
    assert.ok(ps && ps.length >= 2, m.def.type);
    assert.ok(ps.slice(0, -1).every((p) => (p.scale ?? 1) <= 0.5), m.def.type);
    assert.equal(ps.at(-1).scale ?? 1, 1, m.def.type);
    assert.match(ps.at(-1).glsl, /orig\(uv\)/, `${m.def.type} composites over its input`);
  }
});

test("cinema-24: held through feedback, exposed over the shutter from the frame history", () => {
  const f = fragmentFor(cinema24.def);
  assert.equal(f.feedback, true);
  assert.equal(f.history, 4);
  assert.match(f.fragment, /vec4 hist\(int i, vec2 uv\)/);
  assert.match(cinema24.def.glsl, /\.a\)/, "an empty feedback buffer falls back to the live frame");
  // 180° at 60 Hz: open 1.25 display frames; 360° at 60 Hz: 2.5; a 0° shutter or a 24 Hz display: no blend
  assert.deepEqual(shutterWeights(180, 24, 60), [0.25, 0, 0, 0]);
  assert.deepEqual(shutterWeights(360, 24, 60), [1, 0.5, 0, 0]);
  assert.deepEqual(shutterWeights(0, 24, 60), [0, 0, 0, 0]);
  assert.deepEqual(shutterWeights(180, 24, 24), [0, 0, 0, 0]);
  assert.deepEqual(shutterWeights(360, 12, 240), [1, 1, 1, 1]);
  // catches 24 new frames a second at 60 Hz
  const ctx = (frame, time) => ({ frame, time, width: 2, height: 2, safe: 1, input: () => null });
  let caught = 0, frame = 7000;
  for (let i = 0; i < 120; i++) caught += cinema24.def.uniforms.set({ fps: 24, shutter: 180 }, ctx(frame++, 30 + i / 60)).u_new;
  assert.ok(caught >= 47 && caught <= 49, `24/s over 2 s: ${caught}`);
  const w = cinema24.def.uniforms.set({ fps: 24, shutter: 180 }, ctx(frame++, 32)).x_w;
  assert.ok(w[0] > 0.1 && w[0] < 0.4, `estimated display rate gives the 180° weight: ${w}`);
});

test("film-edge draws digits from the frame clock; letterbox covers every aspect choice", () => {
  assert.equal(filmEdge.def.animated, true);
  assert.match(filmEdge.def.glsl, /u_time \* 24\.0/);
  assert.match(filmEdge.def.glsl, /const int SEG\[10\]/);
  assert.match(letterbox.def.glsl, /2\.39.*2\.0.*1\.85.*p_custom/s);
});
