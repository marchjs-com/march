// Tone map: an HDR → SDR highlight curve for bright or clipped footage. The frame is linearised, given an exposure,
// passed through a filmic operator and normalised so `white` (the linear value that should land on display white)
// maps to 1. `preserve` blends the per-channel curve (hues shift towards white in the highlights, the film look) with a
// luminance-only curve (hue and saturation kept).
import { defineVideoFilter } from "../filter.ts";

export const toneMap = defineVideoFilter({
  type: "tone-map",
  label: "Tone map",
  group: "color",
  desc: "Roll off bright or clipped highlights with a filmic curve (ACES, filmic, Reinhard, soft).",
  defaults: { operator: "aces", exposure: 0, white: 2, preserve: 0.5 },
  params: {
    operator: { kind: "choice", options: ["aces", "filmic", "reinhard", "soft"], labels: ["ACES", "Filmic", "Reinhard", "Soft"] },
    exposure: { min: -3, max: 3, step: 0.05, centered: true, unit: "EV" },
    white: { min: 1, max: 16, step: 0.1, label: "White point" },
    preserve: { min: 0, max: 1, step: 0.01, label: "Preserve saturation" },
  },
  glsl: `
vec3 tm_lin(vec3 c){ return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 tm_enc(vec3 c){ c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
vec3 tm_aces(vec3 x){ x *= 0.6; return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
vec3 tm_hable1(vec3 x){ return ((x * (0.15 * x + 0.05) + 0.004) / (x * (0.15 * x + 0.5) + 0.06)) - 0.0666667; }
vec3 tm_hable(vec3 x){ return tm_hable1(2.0 * x); }
vec3 tm_reinhard(vec3 x){ float w2 = p_white * p_white; return x * (1.0 + x / w2) / (1.0 + x); }
vec3 tm_agx(vec3 v){
  const mat3 m = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051,
                      0.0784335999999992, 0.878468636469772, 0.0784336,
                      0.0792237451477643, 0.0791661274605434, 0.879142973793104);
  const mat3 mi = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438,
                       -0.0980208811401368, 1.15190312990417, -0.0980434501171241,
                       -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
  v = clamp(log2(max(m * v, vec3(1e-10))), -12.47393, 4.026069);
  v = (v + 12.47393) / 16.500999;
  vec3 v2 = v * v, v4 = v2 * v2;
  v = 15.5 * v4 * v2 - 40.14 * v4 * v + 31.96 * v4 - 6.868 * v2 * v + 0.4298 * v2 + 0.1191 * v - 0.00232;
  return pow(max(mi * v, vec3(0.0)), vec3(2.2));
}
vec3 tm_op(vec3 x){
  if (p_operator < 0.5) return tm_aces(x);
  if (p_operator < 1.5) return tm_hable(x);
  if (p_operator < 2.5) return tm_reinhard(x);
  return tm_agx(x);
}
vec4 fx(vec2 uv){
  vec4 s = src(uv);
  vec3 x = tm_lin(clamp(s.rgb, 0.0, 1.0)) * exp2(p_exposure);
  float norm = max(luma(tm_op(vec3(p_white))), 1e-4);
  vec3 pc = tm_op(x) / norm;
  float y = luma(x);
  vec3 lc = x * (luma(tm_op(vec3(y))) / norm) / max(y, 1e-5);
  float over = max(max(lc.r, lc.g), lc.b);
  lc = over > 1.0 ? mix(vec3(luma(lc)), lc, clamp((1.0 - luma(lc)) / max(over - luma(lc), 1e-5), 0.0, 1.0)) : lc;
  return vec4(tm_enc(mix(pc, lc, p_preserve)), s.a);
}`,
});
