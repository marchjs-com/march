// Grid guide: framing lines over the picture — rule of thirds, golden ratio, a centre cross, or the action / title
// safe areas (93 % / 90 %). Thin anti-aliased lines with a faint dark edge so they read on bright and dark pictures.
import { defineVideoFilter } from "../filter.ts";

export const gridGuide = defineVideoFilter({
  type: "grid-guide",
  label: "Grid guide",
  group: "camera",
  desc: "Framing guides: rule of thirds, golden ratio, centre cross or safe areas.",
  defaults: { style: "thirds" as "thirds" | "golden" | "center" | "safe", color: "#ffffff", opacity: 0.6, width: 1.5 },
  params: {
    style: { kind: "choice", options: ["thirds", "golden", "center", "safe"], labels: ["Thirds", "Golden ratio", "Centre cross", "Safe areas"], label: "Guide" },
    color: { kind: "color", label: "Line colour" },
    opacity: { min: 0, max: 1, step: 0.01 },
    width: { min: 0.5, max: 5, step: 0.5, unit: "px" },
  },
  identity: (p) => !p.opacity,
  glsl: `
float ln(float d, float w){ return 1.0 - smoothstep(w * 0.5, w * 0.5 + 1.0, abs(d)); }
// lines at fractions a and 1 - a across both axes, in px
float pair(vec2 P, vec2 R, float a, float w){
  return max(max(ln(P.x - a * R.x, w), ln(P.x - (1.0 - a) * R.x, w)), max(ln(P.y - a * R.y, w), ln(P.y - (1.0 - a) * R.y, w)));
}
float rectLine(vec2 P, vec2 R, float k, float w){ return ln(sdBox(P - R * 0.5, R * 0.5 * k), w); }
float guide(vec2 P, vec2 R, float w){
  if (p_style < 0.5) return pair(P, R, 1.0 / 3.0, w);
  if (p_style < 1.5) return pair(P, R, 0.381966, w);
  if (p_style < 2.5){
    vec2 d = abs(P - R * 0.5); float s = R.y * 0.04;
    return max(ln(d.x, w) * step(d.y, s), ln(d.y, w) * step(d.x, s));
  }
  return max(rectLine(P, R, 0.93, w), rectLine(P, R, 0.9, w) * 0.7);
}
vec4 fx(vec2 uv){
  vec4 c = src(uv);
  vec2 R = u_res, P = uv * R;
  float w = p_width * max(R.y / 1080.0, 0.5);
  float l = guide(P, R, w), halo = guide(P, R, w + 2.0);
  c.rgb = mix(c.rgb, c.rgb * 0.55, (halo - l) * p_opacity * 0.6);
  c.rgb = mix(c.rgb, p_color, l * p_opacity);
  return c;
}`,
});
