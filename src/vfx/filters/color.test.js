// Colour filters (lut, tone-map, auto-white-balance, color-match): registered, defaults within their ranges, identity,
// the fragment declares every p_ / u_ uniform the GLSL reads, the LUT strip layout (and a CPU replay of the shader's
// lookup on it), and colorStats in OKLab.
import { test } from "node:test";
import assert from "node:assert/strict";
import { videoFilterDef } from "../filter.ts";
import { fragmentFor } from "../glsl.ts";
import { lut, lutStrip } from "./lut.ts";
import { toneMap } from "./tone-map.ts";
import { autoWhiteBalance } from "./auto-white-balance.ts";
import { colorMatch, colorStats, oklab } from "./color-match.ts";

const all = { lut, "tone-map": toneMap, "auto-white-balance": autoWhiteBalance, "color-match": colorMatch };
const BUILTIN = new Set(["u_src", "u_orig", "u_back", "u_res", "u_time", "u_frame", "u_mix", "u_safe"]);

test("every filter is registered and its maker fills the defaults", () => {
  for (const [type, make] of Object.entries(all)) {
    const def = videoFilterDef(type);
    assert.ok(def, type);
    assert.equal(make.def, def);
    const v = make({});
    assert.equal(v.type, type);
    assert.deepEqual(v.params, def.defaults);
    assert.equal(def.group, "color");
  }
});

test("defaults sit inside their param ranges / options", () => {
  for (const type of Object.keys(all)) {
    const def = videoFilterDef(type);
    for (const [k, spec] of Object.entries(def.params ?? {})) {
      const v = def.defaults[k];
      assert.ok(k in def.defaults, `${type}.${k} has a default`);
      if (spec.kind === "choice") assert.ok(spec.options.includes(v), `${type}.${k}`);
      else if (!spec.kind || spec.kind === "number") assert.ok(v >= spec.min && v <= spec.max, `${type}.${k}=${v} in [${spec.min}, ${spec.max}]`);
    }
  }
});

test("the fragment declares every p_ / u_ uniform and t_ texture the GLSL reads and defines fx()", () => {
  for (const type of Object.keys(all)) {
    const def = videoFilterDef(type);
    const passes = def.passes ?? [{ glsl: def.glsl }];
    passes.forEach((p, i) => {
      const src = fragmentFor(def, i);
      assert.match(src.fragment, /vec4 fx\(/, `${type}#${i}`);
      for (const name of new Set(p.glsl.match(/\bp_\w+/g) ?? [])) assert.ok(src.uniforms.includes(name), `${type}#${i} declares ${name}`);
      for (const name of new Set(p.glsl.match(/\bu_\w+/g) ?? [])) {
        if (BUILTIN.has(name)) continue;
        assert.match(def.uniforms?.decl ?? "", new RegExp(`\\b${name}\\b`), `${type}#${i} declares ${name}`);
      }
      for (const name of new Set(p.glsl.match(/\bt_\w+/g) ?? [])) assert.ok(src.textures.includes(name.slice(2)), `${type}#${i} has texture ${name}`);
    });
    if (def.uniforms) {
      const set = def.uniforms.set(def.defaults, { time: 0, frame: 0, width: 64, height: 36, safe: 1, input: () => null });
      for (const name of def.uniforms.decl.match(/\bu_\w+/g)) assert.ok(name in set, `${type} sets ${name}`);
    }
  }
});

test("data params are not uniforms", () => {
  assert.ok(!fragmentFor(lut.def).uniforms.includes("p_lut"));
  const cm = fragmentFor(colorMatch.def).uniforms;
  assert.ok(!cm.includes("p_reference") && !cm.includes("p_source"));
});

test("auto-white-balance: a tiny averaging pass then a full-size correction", () => {
  const def = autoWhiteBalance.def;
  assert.equal(def.passes.length, 2);
  assert.equal(def.passes[0].scale, 1 / 32);
  assert.equal(def.passes[1].scale ?? 1, 1);
  assert.match(def.passes[1].glsl, /orig\(uv\)/);
  assert.equal((def.passes[1].glsl.match(/src\(/g) ?? []).length, 1, "one src() in a 4×4 loop = 16 taps");
  assert.ok(!def.feedback);
});

const identityLut = (n) => {
  const data = new Float32Array(n * n * n * 3);
  const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  for (let b = 0; b < n; b++) for (let g = 0; g < n; g++) for (let r = 0; r < n; r++) {
    const i = ((b * n + g) * n + r) * 3;
    data[i] = lin(r / (n - 1)); data[i + 1] = lin(g / (n - 1)); data[i + 2] = lin(b / (n - 1));
  }
  return { size: n, data };
};

test("identity: no LUT or intensity 0; no stats or strength 0; strength 0", () => {
  const L = identityLut(2);
  assert.equal(lut.def.identity(lut.def.defaults), true);
  assert.equal(lut.def.identity({ lut: L, intensity: 0 }), true);
  assert.equal(lut.def.identity({ lut: L, intensity: 0.5 }), false);
  const st = { mean: [0.5, 0, 0], std: [0.1, 0.02, 0.02] };
  assert.equal(colorMatch.def.identity(colorMatch.def.defaults), true);
  assert.equal(colorMatch.def.identity({ ...colorMatch.def.defaults, reference: st }), true);
  assert.equal(colorMatch.def.identity({ ...colorMatch.def.defaults, reference: st, source: st, strength: 0 }), true);
  assert.equal(colorMatch.def.identity({ ...colorMatch.def.defaults, reference: st, source: st }), false);
  assert.equal(autoWhiteBalance.def.identity({ strength: 0, method: "mixed" }), true);
  assert.equal(autoWhiteBalance.def.identity(autoWhiteBalance.def.defaults), false);
  assert.equal(toneMap.def.identity, undefined, "a tone curve always changes the picture");
});

test("LUT strip: N·N × N, blue slices side by side, green rows top-down flipped, sRGB-encoded", () => {
  const n = 4, L = identityLut(n), s = lutStrip(L), w = n * n;
  assert.equal(s.length, w * n * 4);
  for (let b = 0; b < n; b++) for (let g = 0; g < n; g++) for (let r = 0; r < n; r++) {
    const o = ((n - 1 - g) * w + b * n + r) * 4;
    assert.ok(Math.abs(s[o] - (255 * r) / (n - 1)) <= 1 && Math.abs(s[o + 1] - (255 * g) / (n - 1)) <= 1 && Math.abs(s[o + 2] - (255 * b) / (n - 1)) <= 1, `${r},${g},${b}`);
    assert.equal(s[o + 3], 255);
  }
  assert.equal(lut.def.uniforms.set({ lut: L, intensity: 1 }).u_lutN, n);
});

test("LUT lookup (the shader's math replayed on the strip) reproduces an identity LUT and a channel swap", () => {
  const n = 5;
  // GL texture with LINEAR filtering after the flip-on-upload: row 0 of the texture = last image row
  const sampler = (strip) => (u, v) => {
    const w = n * n, x = u * w - 0.5, y = v * n - 0.5;
    const x0 = Math.max(0, Math.min(w - 1, Math.floor(x))), x1 = Math.min(w - 1, x0 + 1), fx = Math.max(0, Math.min(1, x - x0));
    const y0 = Math.max(0, Math.min(n - 1, Math.floor(y))), y1 = Math.min(n - 1, y0 + 1), fy = Math.max(0, Math.min(1, y - y0));
    const px = (xx, yy, c) => strip[((n - 1 - yy) * w + xx) * 4 + c] / 255;
    return [0, 1, 2].map((c) => (px(x0, y0, c) * (1 - fx) + px(x1, y0, c) * fx) * (1 - fy) + (px(x0, y1, c) * (1 - fx) + px(x1, y1, c) * fx) * fy);
  };
  const look = (tex, [r, g, bl]) => {
    const n1 = n - 1, b = bl * n1, b0 = Math.floor(b), b1 = Math.min(b0 + 1, n1);
    const x = r * n1 + 0.5, y = (g * n1 + 0.5) / n;
    const l0 = tex((b0 * n + x) / (n * n), y), l1 = tex((b1 * n + x) / (n * n), y);
    return l0.map((v, i) => v + (l1[i] - v) * (b - b0));
  };
  const id = sampler(lutStrip(identityLut(n)));
  for (const c of [[0, 0, 0], [1, 1, 1], [0.25, 0.5, 0.75], [0.9, 0.1, 0.33]]) {
    look(id, c).forEach((v, i) => assert.ok(Math.abs(v - c[i]) < 0.01, `identity ${c} → ${look(id, c)}`));
  }
  const base = identityLut(n), swap = new Float32Array(base.data.length);
  for (let i = 0; i < swap.length; i += 3) { swap[i] = base.data[i + 2]; swap[i + 1] = base.data[i + 1]; swap[i + 2] = base.data[i]; }
  const sw = sampler(lutStrip({ size: n, data: swap }));
  const out = look(sw, [0.75, 0.5, 0.25]);
  assert.ok(Math.abs(out[0] - 0.25) < 0.01 && Math.abs(out[2] - 0.75) < 0.01, `swap → ${out}`);
});

test("colorStats: OKLab mean and spread of sRGB bytes", () => {
  const px = (r, g, b, n = 16) => { const a = new Uint8Array(n * 4); for (let i = 0; i < n; i++) a.set([r, g, b, 255], i * 4); return a; };
  const white = colorStats(px(255, 255, 255));
  assert.ok(Math.abs(white.mean[0] - 1) < 1e-3 && Math.abs(white.mean[1]) < 1e-3 && Math.abs(white.mean[2]) < 1e-3);
  assert.ok(white.std.every((s) => s < 1e-3));
  const gray = colorStats(px(119, 119, 119));
  assert.ok(gray.mean[0] > 0.55 && gray.mean[0] < 0.62, `mid gray L ${gray.mean[0]}`);
  const warm = colorStats(px(230, 180, 120));
  assert.ok(warm.mean[2] > 0.03, "orange has a positive b");
  const half = new Uint8Array(32 * 4);
  for (let i = 0; i < 32; i++) half.set(i < 16 ? [0, 0, 0, 255] : [255, 255, 255, 255], i * 4);
  const h = colorStats(half);
  assert.ok(Math.abs(h.mean[0] - 0.5) < 1e-3 && Math.abs(h.std[0] - 0.5) < 1e-3, "black / white half and half: L 0.5 ± 0.5");
  assert.deepEqual(oklab(0, 0, 0), [0, 0, 0]);
});

test("color-match uniforms carry the stats (neutral when missing)", () => {
  const st = { mean: [0.6, 0.01, 0.02], std: [0.2, 0.03, 0.04] };
  const u = colorMatch.def.uniforms.set({ ...colorMatch.def.defaults, reference: st, source: null });
  assert.deepEqual(u.u_refMean, st.mean);
  assert.deepEqual(u.u_refStd, st.std);
  assert.deepEqual(u.u_srcMean, [0, 0, 0]);
  assert.deepEqual(u.u_srcStd, [1, 1, 1]);
});
