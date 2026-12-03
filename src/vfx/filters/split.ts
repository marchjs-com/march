// Split screen: 2, 3 or 4 side by side (or stacked), 2×2 or 3×3, filled from up to four inputs: the first cell is the
// filter's own input ("a"), the next ones the renderer inputs "b", "c", "d" (a missing one repeats "a"); every cell is
// cover-fitted, with a gap, its colour and rounded cells.
import { defineVideoFilter } from "../filter.ts";
import { COVER } from "../composite-kit.ts";

export const split = defineVideoFilter({
  type: "split",
  label: "Split screen",
  group: "composite",
  desc: "Several inputs side by side, stacked or in a grid, with gaps and rounded cells.",
  defaults: { layout: "2" as "2" | "3" | "4" | "2x2" | "3x3", direction: "columns" as "columns" | "rows", gap: 0.012, gapColor: "#0b0c10", radius: 0 },
  params: {
    layout: { kind: "choice", options: ["2", "3", "4", "2x2", "3x3"], labels: ["2", "3", "4", "2×2", "3×3"] },
    direction: { kind: "choice", options: ["columns", "rows"], labels: ["Side by side", "Stacked"] },
    gap: { min: 0, max: 0.06, step: 0.001 },
    gapColor: { kind: "color", label: "Gap colour" },
    radius: { min: 0, max: 0.5, step: 0.01, label: "Corner radius" },
  },
  uniforms: { decl: "uniform vec3 x_has;", set: (_p, ctx) => ({ x_has: [ctx.input("b") ? 1 : 0, ctx.input("c") ? 1 : 0, ctx.input("d") ? 1 : 0] }) },
  textures: { b: (_p, ctx) => ctx.input("b"), c: (_p, ctx) => ctx.input("c"), d: (_p, ctx) => ctx.input("d") },
  glsl: `${COVER}
vec3 cell(int k, vec2 q, float a){
  if (k == 1 && x_has.x > 0.5) return texture(t_b, coverUV(q, vec2(textureSize(t_b, 0)), a)).rgb;
  if (k == 2 && x_has.y > 0.5) return texture(t_c, coverUV(q, vec2(textureSize(t_c, 0)), a)).rgb;
  if (k == 3 && x_has.z > 0.5) return texture(t_d, coverUV(q, vec2(textureSize(t_d, 0)), a)).rgb;
  return src(coverUV(q, u_res, a)).rgb;
}
vec4 fx(vec2 uv){
  float n = p_layout < 2.5 ? p_layout + 2.0 : p_layout - 1.0;
  vec2 g = p_layout < 2.5 ? (p_direction > 0.5 ? vec2(1.0, n) : vec2(n, 1.0)) : vec2(n);
  vec2 R = u_res, P = uv * R;
  float gap = p_gap * R.y;
  vec2 cs = (R - gap * (g + 1.0)) / g;
  vec2 i = clamp(floor((P - gap * 0.5) / (cs + gap)), vec2(0.0), g - 1.0);
  vec2 o = gap + i * (cs + gap);
  vec2 lp = P - o;
  float r = p_radius * min(cs.x, cs.y);
  float d = sdBox(lp - cs * 0.5, cs * 0.5 - r) - r;
  // cells numbered row by row from the top left
  int k = int(mod((g.y - 1.0 - i.y) * g.x + i.x, 4.0));
  vec3 c = cell(k, clamp(lp / cs, 0.0, 1.0), cs.x / max(cs.y, 1.0));
  return vec4(mix(c, p_gapColor, smoothstep(-0.75, 0.75, d)), 1.0);
}`,
});
