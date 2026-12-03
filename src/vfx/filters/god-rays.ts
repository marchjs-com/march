// God rays: volumetric light. The bright parts of the picture (sky through leaves, a window, the sun behind a
// silhouette) are smeared radially from a light point with a falling weight, so beams fan out from it through the gaps.
// 48 jittered taps at half size, a short second radial pass smooths the jitter, the beams are tinted and screened on.
import { defineVideoFilter } from "../filter.ts";

export const godRays = defineVideoFilter({
  type: "god-rays",
  label: "God rays",
  group: "cinematic",
  desc: "Beams of light fanning out from a light point through the bright gaps of the picture.",
  defaults: { position: [0.5, 0.15] as readonly [number, number], threshold: 0.65, length: 0.6, decay: 0.96, intensity: 0.8, color: "#ffeccc" },
  params: {
    position: { kind: "point", label: "Light position" },
    threshold: { min: 0.3, max: 0.95, step: 0.01, label: "Brightness threshold" },
    length: { min: 0.1, max: 1, step: 0.01, label: "Density" },
    decay: { min: 0.9, max: 0.995, step: 0.001 },
    intensity: { min: 0, max: 2, step: 0.01 },
    color: { kind: "color" },
  },
  identity: (p) => p.intensity <= 0,
  passes: [
    {
      scale: 0.5,
      glsl: `
vec4 fx(vec2 uv){
  vec3 c = src(uv).rgb;
  return vec4(c * smoothstep(p_threshold, p_threshold + 0.2, luma(c)), 1.0);
}`,
    },
    {
      scale: 0.5,
      glsl: `
vec4 fx(vec2 uv){
  vec2 L = p_position;
  vec2 d = (uv - L) * p_length / 48.0;
  vec2 q = uv - d * hash(uv * u_res);
  vec3 acc = vec3(0.0); float w = 1.0, tw = 0.0;
  for (int i = 0; i < 48; i++){ acc += src(q).rgb * w; tw += 1.0; w *= p_decay; q -= d; }
  return vec4(acc / tw * 2.0, 1.0);
}`,
    },
    {
      scale: 0.5,
      glsl: `
vec4 fx(vec2 uv){
  vec2 d = (uv - p_position) * p_length * 0.0025;
  vec3 acc = vec3(0.0);
  for (int i = -6; i <= 6; i++) acc += src(uv + d * float(i)).rgb;
  return vec4(acc / 13.0, 1.0);
}`,
    },
    {
      glsl: `
vec4 fx(vec2 uv){
  vec4 o = orig(uv);
  vec3 rays = src(uv).rgb;
  vec3 col = p_color / max(max(p_color.r, max(p_color.g, p_color.b)), 0.05);
  vec3 beam = mix(vec3(luma(rays)), rays, 0.35) * col * p_intensity * 1.6;
  return vec4(screen(o.rgb, clamp(beam, 0.0, 1.0)), o.a);
}`,
    },
  ],
});
