// Trails: bright (or dark) parts leave fading streaks behind as they move: light painting, neon dancers, sparklers.
// The trail is the previous output, dimmed, kept only where it is brighter than the threshold, and may shift its hue
// as it ages for rainbow tails.
import { defineVideoFilter } from "../filter.ts";

export const trails = defineVideoFilter({
  type: "trails",
  label: "Trails",
  group: "time",
  desc: "Bright things leave fading light trails, optionally shifting colour as they age.",
  feedback: true,
  defaults: { length: 0.94, threshold: 0.4, softness: 0.15, hue: 0, key: "bright" },
  params: {
    length: { min: 0, max: 0.98, step: 0.01, label: "Length" },
    threshold: { min: 0, max: 1, step: 0.01, label: "Threshold" },
    softness: { min: 0.01, max: 0.5, step: 0.01, label: "Softness" },
    hue: { min: 0, max: 1, step: 0.01, label: "Hue shift" },
    key: { kind: "choice", options: ["bright", "dark"], labels: ["Bright", "Dark"], label: "Keyed on" },
  },
  identity: (p) => !p.length,
  glsl: `
vec4 fx(vec2 uv){
  vec4 s = src(uv);
  vec4 b = back(uv);
  if (b.a < 0.5) b = s;
  float dark = step(0.5, p_key);
  // the trail ages: dims towards black (bright key) or lifts towards white (dark key)
  vec3 t = mix(b.rgb * p_length, 1.0 - (1.0 - b.rgb) * p_length, dark);
  if (p_hue > 0.0) { vec3 h = rgb2hsv(t); h.x = fract(h.x + p_hue * 0.04); t = hsv2rgb(h); }
  float y = mix(luma(t), 1.0 - luma(t), dark);
  float k = smoothstep(p_threshold - p_softness, p_threshold + p_softness, y);
  vec3 c = mix(s.rgb, mix(max(s.rgb, t), min(s.rgb, t), dark), k);
  return vec4(c, s.a);
}`,
});
