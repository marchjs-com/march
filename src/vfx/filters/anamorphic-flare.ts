// Anamorphic flare: long horizontal streaks out of the brightest highlights (street lamps, headlights, the sun on
// water), the signature of a cylindrical lens. Highlights are picked at half size, smeared sideways in three widening
// passes (each keeps part of the previous: a sharp core with a long tail), tinted and screened over the picture.
import { defineVideoFilter, type FilterPass } from "../filter.ts";

const TINTS = ["blue", "amber", "custom"] as const;

// one sideways smear: 8 taps each side, exponential falloff; `w` the tap spacing in frame widths at full length
const smear = (w: number): FilterPass => ({
  scale: 0.5,
  glsl: `
vec4 fx(vec2 uv){
  float st = p_length * ${w.toFixed(4)};
  vec3 s = src(uv).rgb, acc = s; float tw = 1.0;
  for (int i = 1; i <= 8; i++){
    float fi = float(i), wi = exp(-fi * 0.32);
    vec2 o = vec2(fi * st, 0.0);
    acc += (src(uv + o).rgb + src(uv - o).rgb) * wi; tw += 2.0 * wi;
  }
  return vec4(mix(acc / tw, s, 0.3), 1.0);
}`,
});

export const anamorphicFlare = defineVideoFilter({
  type: "anamorphic-flare",
  label: "Anamorphic flare",
  group: "cinematic",
  desc: "Long horizontal light streaks from the brightest highlights, in blue, amber or any tint.",
  defaults: { threshold: 0.82, length: 0.55, intensity: 0.8, tint: "blue" as (typeof TINTS)[number], color: "#7fb4ff" },
  params: {
    threshold: { min: 0.5, max: 0.98, step: 0.01, label: "Highlight threshold" },
    length: { min: 0.05, max: 1, step: 0.01 },
    intensity: { min: 0, max: 2, step: 0.01 },
    tint: { kind: "choice", options: TINTS, labels: ["Blue", "Amber", "Custom"] },
    color: { kind: "color", label: "Custom tint" },
  },
  identity: (p) => p.intensity <= 0,
  passes: [
    {
      // highlights only, averaged over four taps so a one-pixel light is not missed at half size
      scale: 0.5,
      glsl: `
vec4 fx(vec2 uv){
  vec2 e = 0.5 / u_res;
  vec3 c = (src(uv + e).rgb + src(uv - e).rgb + src(uv + vec2(e.x, -e.y)).rgb + src(uv - vec2(e.x, -e.y)).rgb) * 0.25;
  float b = max(c.r, max(c.g, c.b));
  float k = smoothstep(p_threshold, mix(p_threshold, 1.0, 0.7) + 0.01, b);
  return vec4(c * k * k, 1.0);
}`,
    },
    smear(0.004),
    smear(0.016),
    smear(0.05),
    {
      glsl: `
vec4 fx(vec2 uv){
  vec4 o = orig(uv);
  vec3 s = src(uv).rgb;
  vec3 tint = p_tint < 0.5 ? vec3(0.32, 0.58, 1.0) : p_tint < 1.5 ? vec3(1.0, 0.6, 0.26) : p_color;
  tint /= max(max(tint.r, max(tint.g, tint.b)), 0.05);
  float y = luma(s);
  // mostly the tint, a little of the light's own colour; a whiter core where the streak is strongest
  vec3 streak = mix(vec3(y), s, 0.2) * tint * 5.0 * p_intensity;
  streak += vec3(smoothstep(0.12, 0.5, y * p_intensity)) * 0.35;
  return vec4(screen(o.rgb, clamp(streak, 0.0, 1.0)), o.a);
}`,
    },
  ],
});
