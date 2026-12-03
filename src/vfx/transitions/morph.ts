// Morph: a luminance-driven displacement morph. Each frame's (softened) luminance and its gradient form a flow field;
// the outgoing picture flows along it while the incoming one flows back from the opposite displacement, so shapes
// appear to melt into one another rather than simply crossfade.
import { defineTransition } from "./shared.ts";

export const morph = defineTransition({
  type: "morph",
  label: "Morph",
  desc: "Melt one picture into the next along their light and shade.",
  defaults: { strength: 0.5, detail: 0.5 },
  params: {
    strength: { min: 0, max: 1, step: 0.01 },
    detail: { min: 0, max: 1, step: 0.01, label: "Detail" },
  },
  glsl: `
vec3 morphField(vec2 uv, vec2 s){
  float la = 0.0, lb = 0.0; vec2 ga = vec2(0.0), gb = vec2(0.0);
  for (int i = 0; i < 4; i++) {
    vec2 o = vec2(i == 0 ? 1.0 : i == 1 ? -1.0 : 0.0, i == 2 ? 1.0 : i == 3 ? -1.0 : 0.0);
    float a = luma(src(clamp(uv + o * s, 0.0, 1.0)).rgb), b = luma(to(clamp(uv + o * s, 0.0, 1.0)).rgb);
    la += a; lb += b; ga += o * a; gb += o * b;
  }
  vec2 g = (ga + gb) * 0.5;
  float dl = (lb - la) * 0.25;
  return vec3(g, dl);
}
vec4 trans(vec2 uv, float t){
  t = clamp(t, 0.0, 1.0);
  vec2 s = mix(24.0, 3.0, p_detail) / u_res;
  vec3 f = morphField(uv, s);
  vec2 flow = (f.xy * 0.6 + vec2(f.z, -f.z) * 0.4 + vec2(luma(src(uv).rgb) - luma(to(uv).rgb)) * 0.2) * p_strength * 0.25;
  vec3 a = src(clamp(uv + flow * t, 0.0, 1.0)).rgb;
  vec3 b = to(clamp(uv - flow * (1.0 - t), 0.0, 1.0)).rgb;
  return vec4(mix(a, b, smoothstep(0.15, 0.85, t)), 1.0);
}`,
});
