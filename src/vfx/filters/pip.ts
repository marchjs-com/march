// Picture in picture: a second input (a camera, a clip) in a rounded window with a border and a soft drop shadow,
// in a corner or at any point. Without that input the frame is unchanged.
import { defineVideoFilter } from "../filter.ts";

export const pip = defineVideoFilter({
  type: "pip",
  label: "Picture in picture",
  group: "composite",
  desc: "Shows a second input in a rounded window with border and shadow, in a corner or at a point.",
  defaults: {
    input: "pip", corner: "bottom-right" as "top-left" | "top-right" | "bottom-left" | "bottom-right" | "point",
    point: [0.75, 0.25] as [number, number], size: 0.3, margin: 0.04, radius: 0.12, border: 0.004, borderColor: "#ffffff", shadow: 0.5,
  },
  params: {
    input: { kind: "text", label: "Input" },
    corner: { kind: "choice", options: ["top-left", "top-right", "bottom-left", "bottom-right", "point"], labels: ["Top left", "Top right", "Bottom left", "Bottom right", "Point"], label: "Position" },
    point: { kind: "point", label: "Centre (Point)" },
    size: { min: 0.1, max: 0.7, step: 0.01, label: "Width" },
    margin: { min: 0, max: 0.12, step: 0.005 },
    radius: { min: 0, max: 0.5, step: 0.01, label: "Corner radius" },
    border: { min: 0, max: 0.02, step: 0.001, label: "Border width" },
    borderColor: { kind: "color", label: "Border colour" },
    shadow: { min: 0, max: 1, step: 0.01, label: "Drop shadow" },
  },
  uniforms: { decl: "uniform float x_has;", set: (p, ctx) => ({ x_has: ctx.input(p.input || "pip") ? 1 : 0 }) },
  textures: { pip: (p, ctx) => ctx.input(p.input || "pip") },
  glsl: `
vec4 fx(vec2 uv){
  vec4 c = src(uv);
  if (x_has < 0.5) return c;
  vec2 ts = vec2(textureSize(t_pip, 0));
  vec2 R = u_res, P = uv * R;
  float w = p_size * R.x, h = w * ts.y / max(ts.x, 1.0);
  if (h > R.y * 0.9){ h = R.y * 0.9; w = h * ts.x / max(ts.y, 1.0); }
  vec2 hs = vec2(w, h) * 0.5;
  float m = p_margin * R.y;
  vec2 C;
  if (p_corner > 3.5) C = clamp(p_point * R, hs + m, R - hs - m);
  else C = vec2(p_corner == 0.0 || p_corner == 2.0 ? m + hs.x : R.x - m - hs.x, p_corner < 1.5 ? R.y - m - hs.y : m + hs.y);
  float r = p_radius * min(w, h);
  float d = sdBox(P - C, hs - r) - r;
  // soft drop shadow, a little below
  float blur = R.y * 0.03;
  float ds = sdBox(P - C + vec2(0.0, R.y * 0.012), hs - r) - r;
  c.rgb *= 1.0 - p_shadow * 0.55 * (1.0 - smoothstep(-blur, blur, ds));
  float bw = p_border * R.y;
  vec3 inner = texture(t_pip, clamp((P - C + hs) / (2.0 * hs), 0.0, 1.0)).rgb;
  vec3 win = mix(inner, p_borderColor, bw > 0.0 ? smoothstep(-bw - 0.75, -bw + 0.75, d) : 0.0);
  return vec4(mix(c.rgb, win, 1.0 - smoothstep(-0.75, 0.75, d)), c.a);
}`,
});
