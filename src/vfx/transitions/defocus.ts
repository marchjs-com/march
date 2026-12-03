// Blur: the outgoing clip melts into a soft blur, the two crossfade at the blurriest point, the incoming one comes
// into focus. A golden-angle disc of samples (dithered per pixel) keeps the blur round and smooth.
import { defineTransition } from "./shared.ts";

export const defocus = defineTransition({
  type: "defocus",
  label: "Blur",
  desc: "Defocus out, crossfade, refocus in.",
  defaults: { radius: 0.6, glow: 0.2 },
  params: {
    radius: { min: 0, max: 1, step: 0.01 },
    glow: { min: 0, max: 1, step: 0.01 },
  },
  glsl: `
vec4 trans(vec2 uv, float t){
  t = clamp(t, 0.0, 1.0);
  float env = sin(PI * t);
  float w = smoothstep(0.3, 0.7, t);
  vec2 R = vec2(p_radius * 0.05 * env) / aspect();
  float j = hash(uv * u_res) * TAU;
  vec3 a = vec3(0.0), b = vec3(0.0);
  for (int i = 0; i < 24; i++) {
    float fi = float(i) + 0.5;
    vec2 o = vec2(cos(fi * 2.39996 + j), sin(fi * 2.39996 + j)) * sqrt(fi / 24.0) * R;
    vec2 q = clamp(uv + o, 0.0, 1.0);
    if (w < 1.0) a += src(q).rgb;
    if (w > 0.0) b += to(q).rgb;
  }
  vec3 c = mix(a, b, w) / 24.0;
  c = screen(c, c * c * p_glow * env * 0.8);
  return vec4(c, 1.0);
}`,
});
