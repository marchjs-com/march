// Paper cutout: the picture rebuilt from a few layers of coloured paper — the softened image cut into lightness bands
// with slightly hand-cut edges, each lighter layer stacked on the darker ones and casting a soft drop shadow on them,
// a pale rim where the light catches the cut, and paper fibre grain over everything.
import { defineVideoFilter } from "../filter.ts";
import { blurPasses } from "../composite-kit.ts";

export const paperCutout = defineVideoFilter({
  type: "paper-cutout",
  label: "Paper cutout",
  group: "artistic",
  desc: "A few stacked layers of cut paper with drop shadows between them and paper grain.",
  defaults: { layers: 5, smooth: 0.5, shadow: 0.6, grain: 0.5, mode: "color" as "color" | "mono", paper: "#e8dcc4" },
  params: {
    layers: { min: 2, max: 8, step: 1 },
    smooth: { min: 0, max: 1, step: 0.01, label: "Simplify" },
    shadow: { min: 0, max: 1, step: 0.01 },
    grain: { min: 0, max: 1, step: 0.01, label: "Paper grain" },
    mode: { kind: "choice", options: ["color", "mono"], labels: ["Colour", "One colour"] },
    paper: { kind: "color", label: "Paper colour" },
  },
  passes: [
    ...blurPasses("(0.002 + p_smooth * 0.014)", { rounds: 1, scale: 0.5 }),
    {
      glsl: `
// the layer a point belongs to (lighter = higher in the stack), its edge wobbling like a scissor cut
float lev(vec2 uv){
  vec2 q = uv * aspect() * 9.0;
  float cut = (vnoise(q * 6.0) - 0.5) * 0.035 + (vnoise(q * 1.3) - 0.5) * 0.03;
  return floor(clamp(luma(src(uv).rgb) + cut, 0.0, 0.999) * p_layers);
}
vec4 fx(vec2 uv){
  float k = lev(uv), n = max(p_layers - 1.0, 1.0);
  vec3 c = src(uv).rgb, h = rgb2hsv(c);
  float v = mix(0.16, 0.96, k / n);
  vec3 col;
  if (p_mode < 0.5){
    // colour paper: hue in 12 sheets, saturation in 3
    h.x = floor(h.x * 12.0 + 0.5) / 12.0;
    h.y = floor(h.y * 3.0 + 0.5) / 3.0 * 0.8;
    col = hsv2rgb(vec3(h.x, h.y, v));
  } else col = p_paper * v * 1.05;
  // drop shadow from the layers above, light from the top left
  vec2 dir = normalize(vec2(1.0, -1.0)) / u_res * u_res.y * 0.006;
  float sh = 0.0;
  for (int i = 1; i <= 4; i++){ float s = float(i); sh += step(k + 0.5, lev(uv - dir * s)) * (1.15 - s * 0.2); }
  col *= 1.0 - p_shadow * 0.42 * clamp(sh / 2.5, 0.0, 1.0);
  // the cut edge catching the light
  float rim = step(lev(uv - dir * 0.35), k - 0.5);
  col = mix(col, col * 1.18 + 0.04, rim * 0.6);
  // paper fibres and tooth
  vec2 g = uv * u_res;
  float fib = fbm(g * vec2(0.012, 0.05) + k * 7.0) - 0.5, tooth = hash(floor(g)) - 0.5;
  col *= 1.0 + p_grain * (fib * 0.16 + tooth * 0.06);
  return vec4(clamp(col, 0.0, 1.0), 1.0);
}`,
    },
  ],
});
