// Bokeh: out-of-focus highlights become soft discs of light: tall ovals like an anamorphic lens, round, or the hexagons
// of a six-blade iris. Highlights are picked at a quarter size, gathered over a 64-tap golden-angle disc of the chosen
// shape (a slightly brighter rim, like real glass), then screened over the picture.
import { defineVideoFilter } from "../filter.ts";

const SHAPES = ["oval", "round", "hex"] as const;

export const bokeh = defineVideoFilter({
  type: "bokeh",
  label: "Bokeh",
  group: "cinematic",
  desc: "Turns highlights into soft discs of light: anamorphic ovals, round or hexagonal.",
  defaults: { shape: "oval" as (typeof SHAPES)[number], size: 0.035, threshold: 0.78, intensity: 1, rim: 0.4 },
  params: {
    shape: { kind: "choice", options: SHAPES, labels: ["Oval (anamorphic)", "Round", "Hexagon"] },
    size: { min: 0.01, max: 0.08, step: 0.001 },
    threshold: { min: 0.5, max: 0.98, step: 0.01, label: "Highlight threshold" },
    intensity: { min: 0, max: 2, step: 0.01 },
    rim: { min: 0, max: 1, step: 0.01, label: "Bright rim" },
  },
  identity: (p) => p.intensity <= 0,
  passes: [
    {
      scale: 0.25,
      glsl: `
vec4 fx(vec2 uv){
  vec2 e = 0.75 / u_res;
  vec3 c = (src(uv + e).rgb + src(uv - e).rgb + src(uv + vec2(e.x, -e.y)).rgb + src(uv - vec2(e.x, -e.y)).rgb) * 0.25;
  vec3 m = max(max(src(uv + e).rgb, src(uv - e).rgb), max(src(uv + vec2(e.x, -e.y)).rgb, src(uv - vec2(e.x, -e.y)).rgb));
  c = mix(c, m, 0.5);
  return vec4(c * smoothstep(p_threshold, mix(p_threshold, 1.0, 0.6) + 0.01, luma(c)), 1.0);
}`,
    },
    {
      scale: 0.25,
      glsl: `
vec4 fx(vec2 uv){
  float ar = u_res.x / u_res.y;
  vec3 acc = vec3(0.0); float tw = 0.0;
  for (int i = 0; i < 64; i++){
    float fi = float(i);
    float r = sqrt((fi + 0.5) / 64.0), ang = fi * 2.3999632;
    // hexagon: pull the radius onto the hexagon's edge at this angle
    if (p_shape > 1.5) r *= 0.866 / cos(mod(ang, PI / 3.0) - PI / 6.0) * 0.95;
    vec2 o = vec2(cos(ang), sin(ang)) * r;
    if (p_shape < 0.5) o.x *= 0.62;
    float w = 1.0 + p_rim * 2.0 * pow(r, 6.0);
    acc += src(uv + o * p_size / vec2(ar, 1.0)).rgb * w; tw += w;
  }
  return vec4(acc / tw, 1.0);
}`,
    },
    {
      glsl: `
vec4 fx(vec2 uv){
  vec4 o = orig(uv);
  vec3 b = src(uv).rgb * 3.2 * p_intensity;
  return vec4(screen(o.rgb, clamp(b, 0.0, 1.0)), o.a);
}`,
    },
  ],
});
