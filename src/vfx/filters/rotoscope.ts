// Rotoscope: the footage traced as an animated drawing — two passes of an edge-keeping smoothing (a weighted
// Kuwahara: each pixel takes the mean of its calmest neighbourhood quadrant) flatten it into colour regions, which are
// then quantized to a few tones and drawn over with clean, dark outlines.
import { defineVideoFilter } from "../filter.ts";

// generalized Kuwahara: four quadrants of 4×4 taps, blended by how calm (low variance) each one is
const KUWAHARA = `
vec4 quad(vec2 uv, vec2 d, vec2 px){
  vec3 m = vec3(0.0), q = vec3(0.0);
  for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++){
    vec3 c = src(uv + vec2(float(i), float(j)) * d * px).rgb; m += c; q += c * c; }
  m /= 16.0; q = max(q / 16.0 - m * m, 0.0);
  return vec4(m, q.r + q.g + q.b);
}
vec4 fx(vec2 uv){
  vec2 px = (0.75 + p_smooth * 1.75) / u_res;
  vec4 a = quad(uv, vec2(-1.0, -1.0), px), b = quad(uv, vec2(1.0, -1.0), px), c = quad(uv, vec2(-1.0, 1.0), px), d = quad(uv, vec2(1.0, 1.0), px);
  vec4 w = 1.0 / (1.0 + pow(vec4(a.w, b.w, c.w, d.w) * 600.0, vec4(2.0)));
  return vec4((a.rgb * w.x + b.rgb * w.y + c.rgb * w.z + d.rgb * w.w) / (w.x + w.y + w.z + w.w), 1.0);
}`;

export const rotoscope = defineVideoFilter({
  type: "rotoscope",
  label: "Rotoscope",
  group: "artistic",
  desc: "Traced animation look: flat colour regions with a few tones and clean dark outlines.",
  defaults: { smooth: 0.6, levels: 6, outline: 0.8, width: 1.2, vivid: 0.2 },
  params: {
    smooth: { min: 0, max: 1, step: 0.01, label: "Flatten" },
    levels: { min: 3, max: 12, step: 1, label: "Tones" },
    outline: { min: 0, max: 1, step: 0.01 },
    width: { min: 0.5, max: 3, step: 0.1, unit: "px", label: "Line width" },
    vivid: { min: 0, max: 1, step: 0.01, label: "Vividness" },
  },
  passes: [
    { glsl: KUWAHARA },
    { glsl: KUWAHARA },
    {
      glsl: `
float qz(float x, float n){ float k = x * n; return (floor(k) + smoothstep(0.38, 0.62, fract(k))) / n; }
float lum(vec2 uv){ return luma(src(uv).rgb); }
vec4 fx(vec2 uv){
  vec3 c = src(uv).rgb, h = rgb2hsv(c);
  // flat tones: value and saturation in a few soft-edged steps, hue kept
  h.y = clamp(qz(h.y, max(2.0, p_levels * 0.5)) * (1.0 + p_vivid * 0.6), 0.0, 1.0);
  h.z = qz(h.z, p_levels);
  vec3 flat_ = hsv2rgb(h);
  // outlines: Sobel on the smoothed picture (only real region borders survive the smoothing)
  vec2 e = p_width / u_res;
  float tl = lum(uv + vec2(-e.x, e.y)), t = lum(uv + vec2(0.0, e.y)), tr = lum(uv + e);
  float l = lum(uv - vec2(e.x, 0.0)), r = lum(uv + vec2(e.x, 0.0));
  float bl = lum(uv - e), b = lum(uv - vec2(0.0, e.y)), br = lum(uv + vec2(e.x, -e.y));
  float gx = (tr + 2.0 * r + br) - (tl + 2.0 * l + bl), gy = (tl + 2.0 * t + tr) - (bl + 2.0 * b + br);
  float line = smoothstep(0.1, 0.32, length(vec2(gx, gy))) * p_outline;
  return vec4(mix(flat_, flat_ * 0.1, line), 1.0);
}`,
    },
  ],
});
