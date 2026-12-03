// Outline: hand-drawn line art — the picture's edges traced as wobbly pencil or ink strokes (two slightly offset
// passes, like a sketch drawn over), optional cross-hatching in the shadows, over paper; line-only or over a washed
// colour. `boil` redraws the wobble a few times a second, like hand-drawn animation frames.
import { defineVideoFilter } from "../filter.ts";

export const outline = defineVideoFilter({
  type: "outline",
  label: "Outline",
  group: "artistic",
  desc: "Hand-drawn pencil or ink line art over paper, with wobbly strokes, hatching and an optional colour wash.",
  animated: true,
  defaults: {
    mode: "lines" as "lines" | "color", medium: "pencil" as "pencil" | "ink", detail: 0.55, weight: 1.2, wobble: 0.5, hatch: 0.4,
    boil: false, ink: "#1d1b22", paper: "#f6f1e6",
  },
  params: {
    mode: { kind: "choice", options: ["lines", "color"], labels: ["Lines only", "Over colour"] },
    medium: { kind: "choice", options: ["pencil", "ink"], labels: ["Pencil", "Ink"] },
    detail: { min: 0, max: 1, step: 0.01 },
    weight: { min: 0.5, max: 3, step: 0.1, unit: "px", label: "Line weight" },
    wobble: { min: 0, max: 1, step: 0.01 },
    hatch: { min: 0, max: 1, step: 0.01, label: "Hatching" },
    boil: { kind: "bool", label: "Boil (animated lines)" },
    ink: { kind: "color", label: "Line colour" },
    paper: { kind: "color", label: "Paper colour" },
  },
  // reduced motion: lines hold still
  soften: (p, s) => (s < 0.5 ? { ...p, boil: false } : p),
  glsl: `
float lum(vec2 uv){ return luma(src(uv).rgb); }
float edge(vec2 uv, vec2 e){
  float tl = lum(uv + vec2(-e.x, e.y)), t = lum(uv + vec2(0.0, e.y)), tr = lum(uv + e);
  float l = lum(uv - vec2(e.x, 0.0)), r = lum(uv + vec2(e.x, 0.0));
  float bl = lum(uv - e), b = lum(uv - vec2(0.0, e.y)), br = lum(uv + vec2(e.x, -e.y));
  float gx = (tr + 2.0 * r + br) - (tl + 2.0 * l + bl), gy = (tl + 2.0 * t + tr) - (bl + 2.0 * b + br);
  return length(vec2(gx, gy));
}
// a stroke's wobble: the drawing position drifts a little, differently for each "drawing" (seed)
vec2 wob(vec2 uv, float seed){
  vec2 q = uv * aspect() * 7.0 + seed;
  return uv + (vec2(vnoise(q), vnoise(q + 31.7)) - 0.5) * p_wobble * 7.0 / u_res.y;
}
float hatchAt(vec2 g, float a, float seed){
  vec2 q = rot(g, a);
  float d = abs(fract(q.x / 5.0 + vnoise(q * 0.03 + seed) * 0.5) - 0.5) * 2.0;
  return 1.0 - smoothstep(0.08, 0.38, d);
}
vec4 fx(vec2 uv){
  float seed = p_boil > 0.5 ? floor(u_time * 8.0) * 17.31 : 0.0;
  vec2 e = p_weight / u_res;
  float t0 = mix(0.42, 0.06, p_detail);
  // two passes of the hand: a main stroke and a lighter, offset second one
  float s1 = smoothstep(t0, t0 + 0.16, edge(wob(uv, seed), e));
  float s2 = smoothstep(t0 * 1.3, t0 * 1.3 + 0.2, edge(wob(uv, seed + 5.3), e * 0.8)) * 0.55;
  float line = max(s1, s2);
  vec2 g = uv * u_res;
  float L = lum(uv);
  // hatching: one direction in mid shadows, crossed in the deep ones
  float h = hatchAt(g, 0.78, seed) * (1.0 - smoothstep(0.3, 0.55, L)) + hatchAt(g, -0.78, seed + 2.0) * (1.0 - smoothstep(0.1, 0.3, L));
  line = max(line, clamp(h, 0.0, 1.0) * p_hatch * 0.6);
  // pencil: graphite on the paper's tooth (broken, grey); ink: solid
  float tooth = vnoise(g * 0.7 + seed) * 0.6 + hash(floor(g)) * 0.4;
  if (p_medium < 0.5) line *= mix(0.45, 0.9, tooth);
  float grain = (fbm(g * 0.02) - 0.5) * 0.06 + (hash(floor(g * 0.5)) - 0.5) * 0.03;
  vec3 paper = p_paper * (1.0 + grain);
  vec3 base = p_mode < 0.5 ? paper : mix(paper, src(uv).rgb * paper * 1.05, 0.75);
  return vec4(clamp(mix(base, p_ink, clamp(line, 0.0, 1.0)), 0.0, 1.0), 1.0);
}`,
});
