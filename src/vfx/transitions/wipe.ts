// Wipe: a straight edge sweeps across the frame at any angle, with a soft edge.
// angle: the direction the edge moves on screen, 0° = left to right, 90° = top to bottom, 180° = right to left.
import { defineTransition } from "./shared.ts";

export const wipe = defineTransition({
  type: "wipe",
  label: "Wipe",
  desc: "A straight edge sweeps the next clip in, at any angle.",
  defaults: { angle: 0, softness: 0.08 },
  params: {
    angle: { min: -180, max: 180, step: 1, unit: "°" },
    softness: { min: 0, max: 0.5, step: 0.005 },
  },
  glsl: `
vec4 trans(vec2 uv, float t){
  t = clamp(t, 0.0, 1.0);
  vec2 ar = aspect();
  float a = radians(p_angle);
  vec2 dir = vec2(cos(a), -sin(a));
  float h = 0.5 * (ar.x * abs(dir.x) + abs(dir.y));
  float s = max(p_softness * 0.5, 0.75 / u_res.y);
  float e = mix(-h - s, h + s, t);
  float d = dot((uv - 0.5) * ar, dir);
  return vec4(mix(src(uv).rgb, to(uv).rgb, 1.0 - smoothstep(e - s, e + s, d)), 1.0);
}`,
});
