// Page curl: the outgoing frame peels off like a sheet of paper rolled around a cylinder. The fold travels across the
// frame; the rolled part shows the sheet's back (the picture seen through paper, mirrored), shaded round the cylinder;
// the flap lying on top casts a soft shadow on the page, and the roll a shadow on the incoming clip beneath.
// angle: the direction the fold travels, 0° = toward the left (peeled from the right edge), 90° = upward,
// 180° = toward the right; 30° peels from the bottom-right corner.
import { defineTransition } from "./shared.ts";

export const pageCurl = defineTransition({
  type: "page-curl",
  label: "Page curl",
  desc: "Peel the current clip away like a page, with its back side and shadows.",
  defaults: { angle: 30, radius: 0.12, shadow: 0.6, paper: 0.75 },
  params: {
    angle: { min: -180, max: 180, step: 1, unit: "°" },
    radius: { min: 0.04, max: 0.3, step: 0.005 },
    shadow: { min: 0, max: 1, step: 0.01 },
    paper: { min: 0, max: 1, step: 0.01, label: "Back side paper" },
  },
  glsl: `
vec3 curlBack(vec2 p, vec2 dir, float u, float d, vec2 ar, float light){
  vec3 img = src(clamp((p + dir * (u - d)) / ar, 0.0, 1.0)).rgb;
  vec3 paper = vec3(0.96, 0.95, 0.92);
  return mix(mix(img, vec3(luma(img)), 0.3), paper, p_paper) * light;
}
vec4 trans(vec2 uv, float t){
  t = clamp(t, 0.0, 1.0);
  vec2 ar = aspect();
  vec2 p = uv * ar;
  float a = radians(p_angle);
  vec2 dir = vec2(-cos(a), sin(a));
  float r = p_radius;
  float d1 = dir.x * ar.x, d2 = dir.y, d3 = dot(ar, dir);
  float dmin = min(min(0.0, d1), min(d2, d3)), dmax = max(max(0.0, d1), max(d2, d3));
  float L = mix(dmax, dmin - 2.5 * r, t);
  float d = dot(p, dir);
  float kx = dir.x > 1e-5 ? (ar.x - p.x) / dir.x : dir.x < -1e-5 ? -p.x / dir.x : 1e5;
  float ky = dir.y > 1e-5 ? (1.0 - p.y) / dir.y : dir.y < -1e-5 ? -p.y / dir.y : 1e5;
  float uEdge = d + min(kx, ky);
  if (d <= L) {
    float u = 2.0 * L + PI * r - d;
    if (u <= uEdge) return vec4(curlBack(p, dir, u, d, ar, 1.0 - 0.12 * exp(-(L - d) / (0.6 * r))), 1.0);
    float edge = 2.0 * L + PI * r - uEdge;
    float sh = p_shadow * 0.45 * exp(-max(edge - d, 0.0) / (0.02 + 0.15 * r));
    sh = max(sh, p_shadow * 0.25 * exp(-(L - d) / (0.3 * r)));
    return vec4(src(uv).rgb * (1.0 - sh), 1.0);
  }
  if (d <= L + r) {
    float h = asin(clamp((d - L) / r, 0.0, 1.0));
    float uTop = L + r * (PI - h);
    if (uTop <= uEdge) {
      float light = 0.68 + 0.32 * cos(h) + 0.1 * smoothstep(0.75, 1.0, cos(h - 0.7));
      return vec4(curlBack(p, dir, uTop, d, ar, light), 1.0);
    }
    float uLow = L + r * h;
    if (uLow <= uEdge) {
      vec3 img = src(clamp((p + dir * (uLow - d)) / ar, 0.0, 1.0)).rgb;
      return vec4(img * (0.5 + 0.5 * cos(h)), 1.0);
    }
  }
  float sh = p_shadow * 0.6 * (1.0 - smoothstep(0.0, 1.5 * r + 0.02, d - L));
  return vec4(to(uv).rgb * (1.0 - sh), 1.0);
}`,
});
