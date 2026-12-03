// Retro filters (film-8mm, crt, silent-film, toon, pixel, ascii, thermal, night-vision, camcorder): registered, defaults
// within their ranges, identity, the fragment declares every p_ uniform the GLSL reads and defines fx(), no prelude
// helper redefined, soften for the flashing ones, and the glyph / seven-segment tables match their drawings.
import { test } from "node:test";
import assert from "node:assert/strict";
import { videoFilterDef } from "../filter.ts";
import { fragmentFor } from "../glsl.ts";
import { film8mm } from "./film-8mm.ts";
import { crt } from "./crt.ts";
import { silentFilm } from "./silent-film.ts";
import { toon } from "./toon.ts";
import { pixel } from "./pixel.ts";
import { ascii, ASCII_RAMP, ASCII_GLYPHS } from "./ascii.ts";
import { thermal } from "./thermal.ts";
import { nightVision } from "./night-vision.ts";
import { camcorder, CAMCORDER_REC, SEVEN_SEGMENT } from "./camcorder.ts";

const all = { "film-8mm": film8mm, crt, "silent-film": silentFilm, toon, pixel, ascii, thermal, "night-vision": nightVision, camcorder };
const BUILTIN = new Set(["u_src", "u_orig", "u_back", "u_res", "u_time", "u_frame", "u_mix", "u_safe"]);
const PRELUDE_FNS = ["luma", "hash", "hash1", "vnoise", "fbm", "rgb2hsv", "hsv2rgb", "screen", "overlay", "softlight", "rot", "sdBox", "aspect"];

test("every retro filter is registered and its maker fills the defaults", () => {
  for (const [type, make] of Object.entries(all)) {
    const def = videoFilterDef(type);
    assert.ok(def, type);
    assert.equal(make.def, def);
    const v = make({});
    assert.equal(v.type, type);
    assert.deepEqual(v.params, def.defaults);
    assert.equal(def.group, "retro");
    assert.ok(def.label && def.desc, `${type} has a label and a description`);
  }
});

test("defaults sit inside their param ranges / options, and every default has a param", () => {
  for (const type of Object.keys(all)) {
    const def = videoFilterDef(type);
    for (const k of Object.keys(def.defaults)) assert.ok(def.params?.[k], `${type}.${k} has a param spec`);
    for (const [k, spec] of Object.entries(def.params ?? {})) {
      const v = def.defaults[k];
      assert.ok(k in def.defaults, `${type}.${k} has a default`);
      if (spec.kind === "choice") { assert.ok(spec.options.includes(v), `${type}.${k}`); assert.equal(spec.labels?.length ?? spec.options.length, spec.options.length); }
      else if (spec.kind === "bool") assert.equal(typeof v, "boolean", `${type}.${k}`);
      else if (spec.kind === "color") assert.match(v, /^#[0-9a-f]{6}$/i, `${type}.${k}`);
      else if (!spec.kind || spec.kind === "number") assert.ok(v >= spec.min && v <= spec.max, `${type}.${k}=${v} in [${spec.min}, ${spec.max}]`);
    }
  }
});

test("the fragment declares every p_ / u_ uniform the GLSL reads, defines fx() and redefines no prelude helper", () => {
  for (const type of Object.keys(all)) {
    const def = videoFilterDef(type);
    const passes = def.passes ?? [{ glsl: def.glsl }];
    passes.forEach((p, i) => {
      const src = fragmentFor(def, i);
      assert.match(src.fragment, /vec4 fx\(vec2 uv\)/, `${type}#${i}`);
      for (const name of new Set(p.glsl.match(/\bp_\w+/g) ?? [])) assert.ok(src.uniforms.includes(name), `${type}#${i} declares ${name}`);
      for (const name of new Set(p.glsl.match(/\bu_\w+/g) ?? [])) assert.ok(BUILTIN.has(name), `${type}#${i} reads only built-in u_ uniforms (${name})`);
      for (const fn of PRELUDE_FNS) assert.doesNotMatch(p.glsl, new RegExp(`\\b(?:float|vec2|vec3|vec4)\\s+${fn}\\s*\\(`), `${type}#${i} redefines ${fn}`);
      let depth = 0;
      for (const ch of p.glsl) { if (ch === "{") depth++; else if (ch === "}") depth--; assert.ok(depth >= 0, `${type}#${i} braces`); }
      assert.equal(depth, 0, `${type}#${i} balanced braces`);
      assert.doesNotMatch(p.glsl, /\$\{/, `${type}#${i} no unfilled template`);
    });
  }
});

test("multi-pass filters blur at a quarter size and finish at full size reading orig()", () => {
  for (const def of [crt.def, nightVision.def]) {
    assert.equal(def.passes.length, 2);
    assert.equal(def.passes[0].scale, 0.25);
    assert.equal(def.passes[1].scale ?? 1, 1);
    assert.match(def.passes[1].glsl, /orig\(/);
  }
  assert.ok(silentFilm.def.feedback, "silent-film holds frames through its own previous output");
  assert.match(silentFilm.def.glsl, /back\(uv\)/);
});

test("identity: everything off is a no-op where that exists; the looks that always change the picture have none", () => {
  const zero = (def, keys) => ({ ...def.defaults, ...Object.fromEntries(keys.map((k) => [k, 0])) });
  assert.equal(film8mm.def.identity(film8mm.def.defaults), false);
  assert.equal(film8mm.def.identity(zero(film8mm.def, ["weave", "dust", "scratches", "flicker", "fade", "grain", "vignette", "corners"])), true);
  assert.equal(crt.def.identity(crt.def.defaults), false);
  assert.equal(crt.def.identity(zero(crt.def, ["curvature", "maskStrength", "scanlines", "bloom", "vignette", "flicker"])), true);
  assert.equal(camcorder.def.identity(camcorder.def.defaults), false);
  assert.equal(camcorder.def.identity(zero(camcorder.def, ["sharpen", "noise", "overlay"])), true);
  for (const def of [silentFilm.def, toon.def, pixel.def, ascii.def, thermal.def, nightVision.def]) assert.equal(def.identity, undefined, def.type);
});

test("flashing filters declare it and soften: full strength unchanged, zero strength calm", () => {
  const flashing = ["film-8mm", "crt", "silent-film", "camcorder"];
  for (const type of Object.keys(all)) {
    const def = videoFilterDef(type);
    assert.equal(!!def.flashes, flashing.includes(type), `${type} flashes`);
    if (def.flashes) { assert.equal(typeof def.soften, "function", `${type} soften`); assert.deepEqual(def.soften(def.defaults, 1), def.defaults); }
  }
  for (const def of [film8mm.def, crt.def, silentFilm.def]) {
    const p = { ...def.defaults, flicker: 1 };
    assert.equal(def.soften(p, 0).flicker, 0, `${def.type} flicker gone at 0`);
    assert.ok(def.soften(p, 0.5).flicker <= 0.5, `${def.type} flicker lowered at 0.5`);
  }
  assert.equal(film8mm.def.soften(film8mm.def.defaults, 0).weave, 0);
  assert.equal(silentFilm.def.soften(silentFilm.def.defaults, 0).judder, 0);
  assert.equal(camcorder.def.soften(camcorder.def.defaults, 0.3).blink, false);
  for (const type of ["film-8mm", "crt", "silent-film", "thermal", "night-vision", "camcorder"]) assert.ok(videoFilterDef(type).animated, `${type} animated`);
});

const enc = (rows) => rows.reduce((a, r, y) => [...r].reduce((b, ch, x) => (ch === "#" ? b | (1 << (y * 5 + x)) : b), a), 0);
const dots = (g) => g.toString(2).split("").filter((b) => b === "1").length;

test("ascii glyphs: 5×5 drawings, density rising along the ramp, inlined into the shader", () => {
  const draw = {
    " ": [".....", ".....", ".....", ".....", "....."],
    ".": [".....", ".....", ".....", ".....", "..#.."],
    ":": [".....", "..#..", ".....", "..#..", "....."],
    "-": [".....", ".....", ".###.", ".....", "....."],
    "+": [".....", "..#..", ".###.", "..#..", "....."],
    "=": [".....", ".###.", ".....", ".###.", "....."],
    "*": ["..#..", "#.#.#", ".###.", "#.#.#", "..#.."],
    "@": [".###.", "#.#.#", "#.###", "#....", ".####"],
    "#": [".#.#.", "#####", ".#.#.", "#####", ".#.#."],
  };
  assert.equal(ASCII_GLYPHS.length, ASCII_RAMP.length);
  [...ASCII_RAMP].forEach((ch, i) => assert.equal(ASCII_GLYPHS[i], enc(draw[ch]), `glyph ${JSON.stringify(ch)}`));
  for (let i = 1; i < ASCII_GLYPHS.length; i++) assert.ok(dots(ASCII_GLYPHS[i]) > dots(ASCII_GLYPHS[i - 1]), `ramp rises at ${i}`);
  assert.ok(ASCII_GLYPHS.every((g) => g < 2 ** 25));
  assert.match(ascii.def.glsl, new RegExp(`int\\[9\\]\\(${ASCII_GLYPHS.join(", ")}\\)`));
});

test("camcorder: REC letters and seven-segment digits match their drawings", () => {
  const R = ["####.", "#...#", "####.", "#..#.", "#...#"], E = ["#####", "#....", "####.", "#....", "#####"], C = [".####", "#....", "#....", "#....", ".####"];
  assert.deepEqual([...CAMCORDER_REC], [enc(R), enc(E), enc(C)]);
  // segments a b c d e f g lit per digit
  const lit = ["abcdef", "bc", "abdeg", "abcdg", "bcfg", "acdfg", "acdefg", "abc", "abcdefg", "abcdfg"];
  lit.forEach((s, d) => assert.equal(SEVEN_SEGMENT[d], [...s].reduce((b, ch) => b | (1 << "abcdefg".indexOf(ch)), 0), `digit ${d}`));
  assert.match(camcorder.def.glsl, new RegExp(`int\\[10\\]\\(${SEVEN_SEGMENT.join(", ")}\\)`));
  const u = fragmentFor(camcorder.def).uniforms;
  for (const k of ["p_rec", "p_blink", "p_timecode", "p_battery", "p_brackets", "p_ui"]) assert.ok(u.includes(k), k);
  assert.match(fragmentFor(camcorder.def).fragment, /uniform vec3 p_ui;/);
});
