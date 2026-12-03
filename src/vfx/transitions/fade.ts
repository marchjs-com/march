// Fade: a crossfade (mixed in light, so the middle does not sag) or a dip through black or white with an optional hold.
import { defineTransition } from "./shared.ts";

export const fade = defineTransition({
  type: "fade",
  label: "Fade",
  desc: "Crossfade, or dip through black or white.",
  defaults: { mode: "crossfade", hold: 0.1 },
  params: {
    mode: { kind: "choice", options: ["crossfade", "black", "white"] },
    hold: { min: 0, max: 0.4, step: 0.01, label: "Hold" },
  },
  glsl: `
vec4 trans(vec2 uv, float t){
  t = clamp(t, 0.0, 1.0);
  vec3 a = src(uv).rgb, b = to(uv).rgb;
  if (p_mode < 0.5) return vec4(sqrt(mix(a * a, b * b, t)), 1.0);
  vec3 col = p_mode < 1.5 ? vec3(0.0) : vec3(1.0);
  float h = p_hold * 0.5;
  vec3 c = t < 0.5 ? mix(a, col, smoothstep(0.0, 0.5 - h, t)) : mix(col, b, smoothstep(0.5 + h, 1.0, t));
  return vec4(c, 1.0);
}`,
});
