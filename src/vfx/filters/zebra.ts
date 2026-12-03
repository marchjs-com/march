// Zebra: diagonal stripes over areas brighter than a level (exposure warning), moving slowly so they never read as
// part of the picture; an optional second zebra marks areas darker than a low level, striped the other way.
import { defineVideoFilter } from "../filter.ts";

export const zebra = defineVideoFilter({
  type: "zebra",
  label: "Zebra",
  group: "camera",
  desc: "Exposure stripes over areas above a level (and optionally below a low level).",
  animated: true,
  defaults: { level: 95, move: true, width: 6, opacity: 0.85, low: false, lowLevel: 5, lowColor: "#3d7bff" },
  params: {
    level: { min: 50, max: 100, step: 1, unit: "%" },
    move: { kind: "bool", label: "Moving stripes" },
    width: { min: 2, max: 16, step: 1, unit: "px", label: "Stripe width" },
    opacity: { min: 0, max: 1, step: 0.01 },
    low: { kind: "bool", label: "Low zebra" },
    lowLevel: { min: 0, max: 40, step: 1, unit: "%", label: "Low level" },
    lowColor: { kind: "color", label: "Low colour" },
  },
  identity: (p) => !p.opacity,
  glsl: `
vec4 fx(vec2 uv){
  vec4 c = src(uv);
  float y = luma(c.rgb) * 100.0;
  vec2 P = uv * u_res;
  float w = p_width * max(u_res.y / 1080.0, 0.5);
  float t = p_move > 0.5 ? u_time * w * 2.0 : 0.0;
  float aa = 1.0 / w;
  float sa = fract((P.x + P.y + t) / (2.0 * w));
  float s = smoothstep(0.5 - aa, 0.5, sa) - smoothstep(1.0 - aa, 1.0, sa);
  float hi = step(p_level, y);
  c.rgb = mix(c.rgb, mix(vec3(0.05), vec3(0.97), s), hi * p_opacity);
  if (p_low > 0.5){
    float sb = fract((P.x - P.y - t) / (2.0 * w));
    float s2 = smoothstep(0.5 - aa, 0.5, sb) - smoothstep(1.0 - aa, 1.0, sb);
    float lo = step(y, p_lowLevel) * (1.0 - hi);
    c.rgb = mix(c.rgb, p_lowColor, lo * s2 * p_opacity);
  }
  return c;
}`,
});
