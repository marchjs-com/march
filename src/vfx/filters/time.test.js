// Time filters (motion-blur, echo, trails, datamosh, glitch, frame-blend, strobe, flicker, flash, stabilize):
// registered, defaults within their ranges, identity, the fragment declares every p_ uniform the GLSL reads, temporal
// wiring (history / feedback), and every flashing filter's soften() caps the rate under 3 Hz and lowers the amplitude.
import { test } from "node:test";
import assert from "node:assert/strict";
import { videoFilterDef } from "../filter.ts";
import { fragmentFor } from "../glsl.ts";
import { motionBlur } from "./motion-blur.ts";
import { echo } from "./echo.ts";
import { trails } from "./trails.ts";
import { datamosh } from "./datamosh.ts";
import { glitch } from "./glitch.ts";
import { frameBlend } from "./frame-blend.ts";
import { strobe } from "./strobe.ts";
import { flicker } from "./flicker.ts";
import { flash } from "./flash.ts";
import { stabilize } from "./stabilize.ts";

const all = { "motion-blur": motionBlur, echo, trails, datamosh, glitch, "frame-blend": frameBlend, strobe, flicker, flash, stabilize };

test("every filter is registered and its maker fills the defaults", () => {
  for (const [type, make] of Object.entries(all)) {
    const def = videoFilterDef(type);
    assert.ok(def, type);
    assert.equal(make.def, def);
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
      else if (!spec.kind || spec.kind === "number") assert.ok(v >= spec.min && v <= spec.max, `${type}.${k}=${v} in [${spec.min}, ${spec.max}]`);
    }
  }
});

test("the fragment declares every p_ uniform the GLSL reads and defines fx()", () => {
  for (const type of Object.keys(all)) {
    const def = videoFilterDef(type);
    const passes = def.passes ?? [{ glsl: def.glsl }];
    passes.forEach((p, i) => {
      const src = fragmentFor(def, i);
      assert.match(src.fragment, /vec4 fx\(/, type);
      const used = new Set(p.glsl.match(/\bp_\w+/g) ?? []);
      for (const u of used) assert.ok(src.uniforms.includes(u), `${type} declares ${u}`);
      // extra uniforms come with their declaration
      for (const u of p.glsl.match(/\bu_(key|new)\b/g) ?? []) assert.match(def.uniforms?.decl ?? "", new RegExp(`uniform float ${u};`), type);
    });
  }
});

test("temporal wiring: history and feedback where the effect needs it", () => {
  assert.equal(fragmentFor(motionBlur.def).history, 4);
  assert.equal(fragmentFor(frameBlend.def).history, 4);
  assert.match(fragmentFor(frameBlend.def).fragment, /vec4 hist\(int i, vec2 uv\)/);
  for (const d of [echo.def, trails.def, datamosh.def, strobe.def]) assert.equal(fragmentFor(d).feedback, true, d.type);
  assert.equal(fragmentFor(datamosh.def).history, 1);
  // an empty feedback / history buffer (alpha 0) falls back to the live frame instead of black
  for (const d of [echo.def, trails.def, datamosh.def, strobe.def]) assert.match(d.glsl, /\.a\)|\.a < 0\.5/, d.type);
});

test("identity: neutral settings are skipped", () => {
  const id = (m, p) => m.def.identity({ ...m.def.defaults, ...p });
  assert.equal(id(motionBlur, { shutter: 0, ghost: 0 }), true);
  assert.equal(id(motionBlur, {}), false);
  assert.equal(id(echo, { decay: 0 }), true);
  assert.equal(id(trails, { length: 0 }), true);
  assert.equal(id(frameBlend, { amount: 0 }), true);
  assert.equal(id(frameBlend, {}), false);
  assert.equal(id(glitch, { amount: 0, split: 0 }), true);
  assert.equal(id(glitch, { amount: 0 }), false);
  assert.equal(id(flicker, { amount: 0, weave: 0 }), true);
  assert.equal(id(flash, { amount: 0 }), true);
  assert.equal(id(stabilize, {}), true);
  assert.equal(id(stabilize, { dx: 0.02 }), false);
  assert.equal(id(stabilize, { dx: 0.02, strength: 0 }), true);
});

// the rate (Hz) and amplitude each flashing filter can reach
const flashing = {
  glitch: { rate: (p) => p.rate, amp: (p) => p.amount + p.split + p.blocks + p.tears },
  flicker: { rate: (p) => p.speed, amp: (p) => p.amount + p.weave },
  flash: { rate: (p) => 1 / p.period, amp: (p) => p.amount },
  strobe: { rate: (p) => p.rate, amp: (p) => p.dim },
  datamosh: { rate: (p) => p.keyframes, amp: (p) => p.smear + p.refresh },
};
const maxed = (def) => {
  const p = { ...def.defaults };
  for (const [k, s] of Object.entries(def.params)) if (!s.kind || s.kind === "number") p[k] = s.max;
  if (def.type === "flash") p.period = def.params.period.min;
  return p;
};

test("flashing filters are marked and soften() caps the rate under 3 Hz and lowers the amplitude", () => {
  for (const [type, m] of Object.entries(flashing)) {
    const def = videoFilterDef(type);
    assert.equal(def.flashes, true, type);
    assert.equal(typeof def.soften, "function", type);
    const p = maxed(def);
    assert.ok(m.rate(p) > 3, `${type} can go above 3 Hz unguarded`);
    assert.deepEqual(def.soften(p, 1), p, `${type}: full strength untouched`);
    for (const s of [0.75, 0.25, 0]) {
      const q = def.soften(p, s);
      assert.ok(m.rate(q) < 3, `${type} s=${s}: ${m.rate(q)} Hz`);
      assert.ok(m.amp(q) < m.amp(p) || m.amp(p) === 0, `${type} s=${s}: amplitude lowered`);
    }
    // the defaults too
    assert.ok(m.rate(def.soften({ ...def.defaults }, 0.25)) < 3, type);
  }
  for (const d of [motionBlur.def, echo.def, trails.def, frameBlend.def, stabilize.def]) assert.ok(!d.flashes, d.type);
});

test("strobe catches a new frame `rate` times a second; datamosh refreshes on its keyframe period and on a seek", () => {
  const ctx = (frame, time) => ({ frame, time, width: 2, height: 2, safe: 1, input: () => null });
  let caught = 0, frame = 1000;
  for (let i = 0; i < 120; i++) caught += strobe.def.uniforms.set({ rate: 8, dim: 0 }, ctx(frame++, 10 + i / 60)).u_new;
  assert.ok(caught >= 15 && caught <= 17, `8/s over 2 s: ${caught}`);
  // asked twice in one frame (two instances): the same answer
  const a = strobe.def.uniforms.set({ rate: 8, dim: 0 }, ctx(frame, 20)).u_new;
  assert.equal(strobe.def.uniforms.set({ rate: 8, dim: 0 }, ctx(frame, 20)).u_new, a);
  let keys = 0;
  frame = 5000;
  datamosh.def.uniforms.set({ keyframes: 0.5 }, ctx(frame++, 0));
  for (let i = 1; i <= 240; i++) keys += datamosh.def.uniforms.set({ keyframes: 0.5 }, ctx(frame++, i / 60)).u_key;
  assert.equal(keys, 2, "0.5/s over 4 s");
  assert.equal(datamosh.def.uniforms.set({ keyframes: 0 }, ctx(frame++, 4.02)).u_key, 0);
  assert.equal(datamosh.def.uniforms.set({ keyframes: 0 }, ctx(frame++, 1)).u_key, 1, "a seek back refreshes");
});
