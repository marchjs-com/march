// Neon glow: the picture's edges redrawn as glowing tubes of vivid colour (the picture's own hues pushed to full
// saturation, a rainbow sweep or one colour), with a white-hot core and a wide bloom over a darkened picture. With
// `cycle` the hues travel around the colour wheel.
import { defineVideoFilter } from "../filter.ts";
import { blurPasses } from "../composite-kit.ts";

const PALETTES = ["source", "rainbow", "color"] as const;

// edge strength (Sobel on luma) times the neon colour at uv
const NEON = `
vec3 neonAt(vec2 uv){
  vec2 e = (1.0 + p_width * 2.0) / u_res;
  float tl = luma(orig(uv + vec2(-e.x, e.y)).rgb), tc = luma(orig(uv + vec2(0.0, e.y)).rgb), tr = luma(orig(uv + e).rgb);
  float ml = luma(orig(uv - vec2(e.x, 0.0)).rgb), mr = luma(orig(uv + vec2(e.x, 0.0)).rgb);
  float bl = luma(orig(uv - e).rgb), bc = luma(orig(uv - vec2(0.0, e.y)).rgb), br = luma(orig(uv + vec2(e.x, -e.y)).rgb);
  float gx = (tr + 2.0 * mr + br) - (tl + 2.0 * ml + bl), gy = (tl + 2.0 * tc + tr) - (bl + 2.0 * bc + br);
  float t = p_threshold * 0.8;
  float edge = smoothstep(t, t + 0.25, length(vec2(gx, gy)));
  vec3 base = orig(uv).rgb;
  vec3 pc = rgb2hsv(p_color);
  float hue = p_palette < 0.5 ? rgb2hsv(base).x : p_palette < 1.5 ? fract(uv.x * 0.55 + uv.y * 0.35) : pc.x;
  hue = fract(hue + p_cycle * u_time * p_speed * 0.2);
  return hsv2rgb(vec3(hue, p_palette > 1.5 ? max(pc.y, 0.6) : 0.88, 1.0)) * edge;
}`;

export const neonGlow = defineVideoFilter({
  type: "neon-glow",
  label: "Neon glow",
  group: "cinematic",
  desc: "Edges redrawn as glowing neon tubes with bloom over a darkened picture; hues can cycle.",
  animated: true,
  defaults: { palette: "source" as (typeof PALETTES)[number], color: "#ff2bd6", threshold: 0.3, width: 0.3, glow: 0.6, darken: 0.6, cycle: false, speed: 0.3 },
  params: {
    palette: { kind: "choice", options: PALETTES, labels: ["Picture hues", "Rainbow", "One colour"], label: "Colours" },
    color: { kind: "color" },
    threshold: { min: 0, max: 1, step: 0.01, label: "Edge threshold" },
    width: { min: 0, max: 1, step: 0.01, label: "Line width" },
    glow: { min: 0, max: 1, step: 0.01 },
    darken: { min: 0, max: 1, step: 0.01, label: "Darken picture" },
    cycle: { kind: "bool", label: "Cycle hues" },
    speed: { min: 0, max: 1, step: 0.01, label: "Cycle speed" },
  },
  passes: [
    ...blurPasses("(0.004 + p_glow * 0.03)", { pre: `${NEON}\nvec4 pre(vec2 uv){ return vec4(neonAt(uv), 1.0); }` }),
    {
      glsl: `${NEON}
vec4 fx(vec2 uv){
  vec4 o = orig(uv);
  vec3 n = neonAt(uv);
  vec3 bloom = src(uv).rgb;
  vec3 c = o.rgb * (1.0 - p_darken * 0.85);
  c += n * 1.1 + vec3(pow(max(n.r, max(n.g, n.b)), 3.0) * 0.45);
  c += bloom * p_glow * 3.0;
  return vec4(clamp(c, 0.0, 1.0), o.a);
}`,
    },
  ],
});
