// CRT: a picture tube — curved glass with rounded corners, a phosphor mask (aperture grille stripes or a staggered
// shadow mask), scanlines whose beam widens on bright parts, a soft glow around highlights, darker edges and a faint
// rolling shimmer. Two passes: a quarter-size blur for the glow, then the tube.
import { defineVideoFilter } from "../filter.ts";

export const crt = defineVideoFilter({
  type: "crt",
  label: "CRT",
  group: "retro",
  desc: "Picture tube: curved glass, phosphor mask, scanlines, glow, vignette, faint flicker.",
  animated: true,
  flashes: true,
  defaults: { curvature: 0.35, mask: "grille", maskStrength: 0.45, pitch: 3, scanlines: 0.5, bloom: 0.4, vignette: 0.4, flicker: 0.15 },
  params: {
    curvature: { min: 0, max: 1, step: 0.01, label: "Curvature" },
    mask: { kind: "choice", options: ["grille", "shadow"], labels: ["Aperture grille", "Shadow mask"], label: "Mask" },
    maskStrength: { min: 0, max: 1, step: 0.01, label: "Mask strength" },
    pitch: { min: 3, max: 9, step: 1, unit: "px", label: "Mask pitch" },
    scanlines: { min: 0, max: 1, step: 0.01, label: "Scanlines" },
    bloom: { min: 0, max: 1, step: 0.01, label: "Glow" },
    vignette: { min: 0, max: 1, step: 0.01, label: "Vignette" },
    flicker: { min: 0, max: 1, step: 0.01, label: "Flicker" },
  },
  identity: (p) => !p.curvature && !p.maskStrength && !p.scanlines && !p.bloom && !p.vignette && !p.flicker,
  soften: (p, s) => (s >= 1 ? p : { ...p, flicker: p.flicker * s * 0.5 }),
  passes: [
    {
      scale: 0.25,
      glsl: `
vec4 fx(vec2 uv){
  vec3 c = vec3(0.0); float tw = 0.0;
  vec2 st = 0.006 * vec2(1.0 / aspect().x, 1.0);
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++){
    vec2 o = vec2(float(x), float(y));
    float w = exp(-dot(o, o) * 0.3);
    c += src(uv + o * st).rgb * w; tw += w;
  }
  return vec4(c / tw, 1.0);
}`,
    },
    {
      glsl: `
vec4 fx(vec2 uv){
  // curved glass
  vec2 p = uv * 2.0 - 1.0;
  float k = p_curvature * 0.22;
  p *= 1.0 + k * vec2(p.y * p.y, p.x * p.x);
  vec2 q = p * 0.5 + 0.5;
  float rr = 0.02 + 0.08 * p_curvature;
  vec2 pa = p * aspect();
  float edge = sdBox(pa, aspect() - rr) - rr;
  float inside = 1.0 - smoothstep(-3.0 / u_res.y, 0.0, edge);
  vec3 c = orig(clamp(q, 0.0, 1.0)).rgb;
  float y = luma(c);
  // scanlines: the beam is thin on dark parts and fills in on bright ones
  float lines = u_res.y / max(p_pitch * 0.85, 2.0);
  float sl = 0.5 + 0.5 * cos(q.y * lines * TAU);
  float beam = mix(sl, 1.0, 0.35 + 0.55 * y);
  c *= mix(1.0, beam * 1.25, p_scanlines);
  // phosphor mask on the glass
  vec2 px = q * u_res;
  float row = floor(px.y / p_pitch);
  float shift = p_mask > 0.5 ? mod(row, 2.0) * p_pitch * 0.5 : 0.0;
  float sub = mod(floor((px.x + shift) * 3.0 / p_pitch), 3.0);
  vec3 m = vec3(step(sub, 0.5), step(0.5, sub) * step(sub, 1.5), step(1.5, sub));
  if (p_mask > 0.5) m *= 0.75 + 0.25 * smoothstep(0.0, 0.35, abs(fract(px.y / p_pitch) - 0.5));
  float dk = 1.0 - p_maskStrength * 0.75;
  m = mix(vec3(dk), vec3(1.0), m);
  c *= m * mix(1.0, 3.0 / (1.0 + 2.0 * dk), 0.85);
  // glow around highlights
  vec3 b = src(clamp(q, 0.0, 1.0)).rgb;
  c = screen(c, b * b * p_bloom * 0.9);
  // darker edges, faint rolling shimmer
  c *= 1.0 - p_vignette * 0.5 * pow(clamp(length(p) * 0.7071, 0.0, 1.0), 2.2);
  float roll = smoothstep(0.85, 1.0, 0.5 + 0.5 * sin((q.y + u_time * 0.12) * TAU));
  float jit = hash1(floor(u_time * 30.0)) - 0.5;
  c *= 1.0 + p_flicker * (0.05 * roll + 0.04 * jit);
  return vec4(clamp(c, 0.0, 1.0) * inside, 1.0);
}`,
    },
  ],
});
