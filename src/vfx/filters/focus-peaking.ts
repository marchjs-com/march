// Focus peaking: paints the sharp edges (where focus lies) in a colour — a Sobel gradient of the luma above a
// threshold — over the picture, optionally dimmed and desaturated so the highlights stand out.
import { defineVideoFilter } from "../filter.ts";

export const focusPeaking = defineVideoFilter({
  type: "focus-peaking",
  label: "Focus peaking",
  group: "camera",
  desc: "Highlights in-focus edges in a colour.",
  defaults: { color: "#ff2d55", threshold: 0.4, opacity: 1, dim: 0.3 },
  params: {
    color: { kind: "color", label: "Peaking colour" },
    threshold: { min: 0, max: 1, step: 0.01, label: "Sensitivity threshold" },
    opacity: { min: 0, max: 1, step: 0.01 },
    dim: { min: 0, max: 1, step: 0.01, label: "Dim picture" },
  },
  identity: (p) => !p.opacity && !p.dim,
  glsl: `
float L(vec2 uv){ return luma(src(uv).rgb); }
vec4 fx(vec2 uv){
  vec4 c = src(uv);
  vec2 e = 1.0 / u_res;
  float tl = L(uv + vec2(-e.x, e.y)), t = L(uv + vec2(0.0, e.y)), tr = L(uv + e);
  float l = L(uv - vec2(e.x, 0.0)), r = L(uv + vec2(e.x, 0.0));
  float bl = L(uv - e), b = L(uv - vec2(0.0, e.y)), br = L(uv + vec2(e.x, -e.y));
  float gx = (tr + 2.0 * r + br) - (tl + 2.0 * l + bl);
  float gy = (tl + 2.0 * t + tr) - (bl + 2.0 * b + br);
  float g = length(vec2(gx, gy));
  float th = mix(0.08, 0.9, p_threshold);
  float m = smoothstep(th, th * 1.3, g);
  vec3 base = mix(c.rgb, vec3(luma(c.rgb)) * 0.7, p_dim);
  return vec4(mix(base, p_color, m * p_opacity), c.a);
}`,
});
