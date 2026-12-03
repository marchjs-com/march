// Night vision: an image intensifier — the light amplified into a phosphor glow, live grain, highlights blooming,
// seen through a round scope or a pair of binocular eyepieces. Two passes: a quarter-size blur for the bloom, then
// the tube.
import { defineVideoFilter } from "../filter.ts";

export const nightVision = defineVideoFilter({
  type: "night-vision",
  label: "Night Vision",
  group: "retro",
  desc: "Image intensifier: green phosphor, live grain, bloom, round scope or binocular view.",
  animated: true,
  defaults: { gain: 0.5, noise: 0.4, bloom: 0.5, scope: "circle", phosphor: "#74ff8c" },
  params: {
    gain: { min: 0, max: 1, step: 0.01, label: "Gain" },
    noise: { min: 0, max: 1, step: 0.01, label: "Noise" },
    bloom: { min: 0, max: 1, step: 0.01, label: "Bloom" },
    scope: { kind: "choice", options: ["none", "circle", "binocular"], labels: ["None", "Scope", "Binocular"], label: "View" },
    phosphor: { kind: "color", label: "Phosphor" },
  },
  passes: [
    {
      scale: 0.25,
      glsl: `
vec4 fx(vec2 uv){
  float y = 0.0, tw = 0.0;
  vec2 st = 0.007 * vec2(1.0 / aspect().x, 1.0);
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++){
    vec2 o = vec2(float(i), float(j));
    float w = exp(-dot(o, o) * 0.3);
    y += luma(src(uv + o * st).rgb) * w; tw += w;
  }
  return vec4(vec3(y / tw), 1.0);
}`,
    },
    {
      glsl: `
float amp(float y){ float k = 1.5 + 5.0 * p_gain; return (1.0 - exp(-y * k)) / (1.0 - exp(-k)); }
vec4 fx(vec2 uv){
  float y = amp(luma(orig(uv).rgb));
  float b = amp(src(uv).r);
  y += b * b * p_bloom * 0.7;
  // live grain, coarser and stronger in the dark like a real tube, and a rare spark
  vec2 gp = floor(uv * u_res * 0.6);
  float tk = floor(u_time * 30.0);
  y += (hash(gp + tk * vec2(13.7, 7.1)) - 0.5) * 0.32 * p_noise * (1.15 - 0.6 * y);
  y += step(0.9994, hash(gp * 0.5 + tk * 3.3)) * 0.6 * p_noise;
  y = clamp(y, 0.0, 1.2);
  vec3 c = p_phosphor * y;
  c = mix(c, vec3(0.92, 1.0, 0.94), smoothstep(0.8, 1.2, y) * 0.45);
  // the eyepiece
  vec2 a = aspect();
  vec2 p = (uv - 0.5) * a;
  float d, r;
  if (p_scope < 0.5){ d = length(p * vec2(0.6, 1.0)); r = 0.62; }
  else if (p_scope < 1.5){ d = length(p); r = 0.47; }
  else { float off = min(0.23 * a.x, 0.36); d = min(length(p - vec2(off, 0.0)), length(p + vec2(off, 0.0))); r = 0.42; }
  float view = 1.0 - smoothstep(r - 0.025, r, d);
  c *= (1.0 - 0.55 * smoothstep(r * 0.35, r, d)) * (p_scope < 0.5 ? 1.0 : view);
  return vec4(clamp(c, 0.0, 1.0), 1.0);
}`,
    },
  ],
});
