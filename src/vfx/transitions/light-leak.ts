// Light leak: a warm film burn sweeps across the frame, organic (layered noise) and overexposed at its core; the cut
// happens inside the glare, the brightest parts switching first.
// angle: the direction the leak sweeps on screen, 0° = left to right, 90° = top to bottom.
import { defineTransition } from "./shared.ts";

export const lightLeak = defineTransition({
  type: "light-leak",
  label: "Light leak",
  desc: "A warm film burn sweeps across and carries the cut.",
  defaults: { intensity: 0.85, color: "#ff6a1f", glow: "#ffd27a", angle: 20, seed: 7 },
  params: {
    intensity: { min: 0, max: 1, step: 0.01 },
    color: { kind: "color", label: "Burn colour" },
    glow: { kind: "color", label: "Core colour" },
    angle: { min: -180, max: 180, step: 1, unit: "°" },
    seed: { min: 0, max: 100, step: 1 },
  },
  glsl: `
vec4 trans(vec2 uv, float t){
  t = clamp(t, 0.0, 1.0);
  vec2 ar = aspect();
  vec2 p = (uv - 0.5) * ar;
  float a = radians(p_angle);
  vec2 dir = vec2(cos(a), -sin(a));
  float h = 0.5 * (ar.x * abs(dir.x) + abs(dir.y));
  float along = dot(p, dir);
  vec2 n = p * 1.6 + vec2(p_seed * 3.17, p_seed * 1.91);
  float f = fbm(n + dir * t * 1.5);
  float g = fbm(n * 2.3 - dir * t * 0.8 + 4.0);
  float front = mix(-h - 0.6, h + 0.6, t);
  float z = (along - front + (f - 0.5) * 0.9) / (0.35 + 0.25 * g);
  float body = exp(-z * z);
  float env = max(sin(PI * t), 0.0);
  float L = clamp(body * (0.55 + 0.9 * f) * env * p_intensity * 1.6, 0.0, 1.5);
  float cut = smoothstep(0.0, 1.0, clamp(t * 2.0 - 0.5 + (L - 0.4) * 0.5, 0.0, 1.0));
  vec3 base = mix(src(uv).rgb, to(uv).rgb, cut);
  vec3 leak = mix(p_color, p_glow, smoothstep(0.4, 1.1, L)) * min(L, 1.0);
  vec3 c = screen(base, leak);
  c = mix(c, vec3(1.0, 0.97, 0.9), smoothstep(0.85, 1.5, L) * 0.6);
  c += p_color * 0.06 * env * p_intensity;
  return vec4(clamp(c, 0.0, 1.0), 1.0);
}`,
});
