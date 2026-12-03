// Noise texture: flowing procedural textures through the palette: soft clouds (fbm), sharp ridges like mountain ranges
// or lightning veins (ridged), or marbled, folded smoke (domain warp: noise bent by noise). Audio: bass folds the warp
// deeper, mid speeds it up, treble adds a fine shimmer, level brightens.
import { defineVideoFilter } from "../filter.ts";
import { GEN_GLSL, REACT_DEFAULTS, blendParams, paletteParams, reactParams } from "../generative-kit.ts";

export const noiseTexture = defineVideoFilter({
  type: "noise-texture",
  label: "Noise texture",
  group: "generative",
  desc: "Flowing clouds, ridges or marbled smoke (fbm, ridged, domain warp) through a palette.",
  animated: true,
  defaults: {
    kind: "domain-warp", scale: 2.5, speed: 0.3, contrast: 1.2, warp: 1,
    blend: "replace", opacity: 1, colorA: "#050b18", colorB: "#2f5fa8", colorC: "#f2c6ff", ...REACT_DEFAULTS,
  },
  params: {
    kind: { kind: "choice", options: ["fbm", "ridged", "domain-warp"], labels: ["Clouds", "Ridges", "Marble"], label: "Texture" },
    scale: { min: 0.5, max: 8, step: 0.1, label: "Scale" },
    speed: { min: 0, max: 2, step: 0.01, label: "Speed" },
    contrast: { min: 0.5, max: 3, step: 0.01, label: "Contrast" },
    warp: { min: 0, max: 2, step: 0.01, label: "Warp" },
    ...blendParams, ...paletteParams, ...reactParams,
  },
  identity: (p) => !p.opacity,
  glsl: `${GEN_GLSL}
float nzRidged(vec2 p){
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { float n = 1.0 - abs(vnoise(p) * 2.0 - 1.0); v += a * n * n; p = rot(p, 0.6) * 2.03; a *= 0.5; }
  return v;
}
vec4 fx(vec2 uv){
  vec3 base = src(uv).rgb;
  vec2 P = uv * aspect() * p_scale;
  float t = u_time * p_speed * (1.0 + p_mid * 1.5);
  float w = p_warp * (1.0 + p_bass * 0.8);
  float v;
  if (p_kind < 0.5) {
    v = fbm(P + w * 0.5 * vec2(fbm(P + t * 0.2), fbm(P - t * 0.15 + 3.1)) + vec2(t * 0.3, t * 0.17));
  } else if (p_kind < 1.5) {
    vec2 q = P + w * 0.35 * vec2(vnoise(P * 0.7 + t * 0.2), vnoise(P * 0.7 - t * 0.2 + 5.0));
    v = nzRidged(q + vec2(t * 0.12, -t * 0.08)) * 1.25 - 0.1;
  } else {
    vec2 q = vec2(fbm(P + t * 0.1), fbm(P + vec2(5.2, 1.3) - t * 0.12));
    vec2 r = vec2(fbm(P + 4.0 * w * q + vec2(1.7, 9.2) + t * 0.15), fbm(P + 4.0 * w * q + vec2(8.3, 2.8) - t * 0.126));
    v = fbm(P + 4.0 * w * r);
    v = mix(v, v * (0.6 + 0.8 * length(q)), 0.5);
  }
  v = clamp((v - 0.5) * p_contrast + 0.5, 0.0, 1.0);
  vec3 layer = gPal(v);
  layer += p_colorC * p_treble * 0.25 * smoothstep(0.55, 1.0, vnoise(P * 9.0 + u_time * 3.0)) * v;
  layer *= 1.0 + p_level * 0.6;
  return vec4(gBlend(base, layer), 1.0);
}`,
});
