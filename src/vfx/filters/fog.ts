// Fog: rolling banks of mist. Three layers of domain-warped noise drift with the wind at different speeds and scales
// (`depth`: near banks large and fast, far ones fine and slow), thickest near the ground and thinning with height.
// The fog takes a little of the scene's light, so it glows over bright areas instead of greying them flat.
import { defineVideoFilter } from "../filter.ts";

export const fog = defineVideoFilter({
  type: "fog",
  label: "Fog",
  group: "weather",
  desc: "Rolling mist drifting in layers with the wind, densest near the ground.",
  animated: true,
  defaults: { density: 0.5, height: 0.55, falloff: 0.7, speed: 1, wind: 0.3, depth: 0.6, color: "#c9d1d8" },
  params: {
    density: { min: 0, max: 1, step: 0.01 },
    height: { min: 0, max: 1, step: 0.01, label: "Fog height" },
    falloff: { min: 0, max: 1, step: 0.01, label: "Height falloff" },
    speed: { min: 0, max: 2, step: 0.01 },
    wind: { min: -1, max: 1, step: 0.01, centered: true },
    depth: { min: 0, max: 1, step: 0.01 },
    color: { kind: "color" },
  },
  identity: (p) => p.density <= 0,
  glsl: `
vec4 fx(vec2 uv){
  vec4 o = src(uv);
  vec2 p = uv * aspect();
  float t = u_time * p_speed;
  float f = 0.0, tw = 0.0;
  for (int i = 0; i < 3; i++){
    float fi = float(i);
    float near = mix(0.5, fi / 2.0, p_depth);
    float sc = mix(3.2, 1.1, near);
    float sp = mix(0.025, 0.11, near);
    vec2 q = p * sc * vec2(0.6, 1.0) + vec2(fi * 5.2, fi * 1.7);
    q.x -= t * sp * (p_wind * 3.0 + (p_wind < 0.0 ? -0.15 : 0.15));
    // rolling: the banks fold over themselves slowly
    vec2 w = vec2(fbm(q + vec2(0.0, t * 0.04)), fbm(q + vec2(3.1, -t * 0.05)));
    float n = fbm(q + w * 1.3);
    float layer = smoothstep(0.32, 0.78, n);
    float wt = mix(0.7, 1.0, near);
    f += layer * wt; tw += wt;
  }
  f /= tw;
  float top = p_height * 1.2;
  float heightMask = 1.0 - smoothstep(top - 0.45, top + 0.1, uv.y);
  heightMask = mix(1.0, heightMask, p_falloff);
  float veil = clamp(p_density * heightMask * (0.35 + 0.85 * f), 0.0, 0.96);
  vec3 lit = p_color * (0.75 + 0.35 * luma(o.rgb));
  return vec4(mix(o.rgb, lit, veil), o.a);
}`,
});
