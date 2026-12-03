// Thermal: a heat camera's false colour — brightness read as temperature (softened like a low-resolution sensor),
// mapped onto an iron, rainbow or white-hot palette, with the sensor's shimmer and faint column pattern.
import { defineVideoFilter } from "../filter.ts";

export const thermal = defineVideoFilter({
  type: "thermal",
  label: "Thermal",
  group: "retro",
  desc: "Heat camera false colour: iron, rainbow or white-hot palette, sensor noise.",
  animated: true,
  defaults: { palette: "iron", contrast: 0.5, softness: 0.4, noise: 0.25 },
  params: {
    palette: { kind: "choice", options: ["iron", "rainbow", "white-hot"], labels: ["Iron", "Rainbow", "White hot"], label: "Palette" },
    contrast: { min: 0, max: 1, step: 0.01, label: "Contrast" },
    softness: { min: 0, max: 1, step: 0.01, label: "Softness" },
    noise: { min: 0, max: 1, step: 0.01, label: "Noise" },
  },
  glsl: `
vec3 iron(float t){
  vec3 c = mix(vec3(0.0, 0.0, 0.06), vec3(0.2, 0.0, 0.46), smoothstep(0.0, 0.22, t));
  c = mix(c, vec3(0.72, 0.06, 0.45), smoothstep(0.22, 0.45, t));
  c = mix(c, vec3(0.96, 0.42, 0.06), smoothstep(0.45, 0.68, t));
  c = mix(c, vec3(1.0, 0.82, 0.12), smoothstep(0.68, 0.86, t));
  return mix(c, vec3(1.0, 1.0, 0.92), smoothstep(0.86, 1.0, t));
}
vec3 rainbow(float t){
  vec3 c = hsv2rgb(vec3(0.7 * (1.0 - t), 0.85, 0.3 + 0.7 * smoothstep(0.0, 0.35, t)));
  return mix(c, vec3(1.0), smoothstep(0.93, 1.0, t) * 0.6);
}
vec4 fx(vec2 uv){
  // a soft sensor: weighted 3×3 taps, wider with softness
  vec2 o = (1.0 + 4.0 * p_softness) / u_res;
  float y = 0.0, tw = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++){
    float w = (i == 0 && j == 0) ? 2.0 : (i == 0 || j == 0 ? 1.0 : 0.6);
    y += luma(src(uv + vec2(float(i), float(j)) * o).rgb) * w; tw += w;
  }
  y /= tw;
  float t = clamp((y - 0.5) * (1.0 + 1.6 * p_contrast) + 0.5, 0.0, 1.0);
  // sensor shimmer and a faint fixed column pattern
  t += (hash(floor(uv * u_res * 0.5) + fract(u_time * 7.31) * vec2(91.3, 17.7)) - 0.5) * 0.07 * p_noise;
  t += (hash1(floor(uv.x * u_res.x * 0.5) * 0.37) - 0.5) * 0.025 * p_noise;
  t = clamp(t, 0.0, 1.0);
  vec3 c = p_palette < 0.5 ? iron(t) : (p_palette < 1.5 ? rainbow(t) : vec3(t) * vec3(0.97, 0.99, 1.0));
  return vec4(c, 1.0);
}`,
});
