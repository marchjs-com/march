// Toon: cel shading — colours smoothed and stepped into a few soft-edged bands, outlines inked where the picture's
// edges are, at a chosen thickness.
import { defineVideoFilter } from "../filter.ts";

export const toon = defineVideoFilter({
  type: "toon",
  label: "Toon",
  group: "retro",
  desc: "Cel shading: posterized colour bands with inked outlines.",
  defaults: { levels: 5, edges: 0.8, thickness: 1.5, threshold: 0.3, saturation: 0.25, ink: "#16141a" },
  params: {
    levels: { min: 2, max: 10, step: 1, label: "Bands" },
    edges: { min: 0, max: 1, step: 0.01, label: "Ink" },
    thickness: { min: 0.5, max: 4, step: 0.1, unit: "px", label: "Line thickness" },
    threshold: { min: 0.05, max: 0.8, step: 0.01, label: "Line threshold" },
    saturation: { min: -0.5, max: 1, step: 0.01, centered: true, label: "Saturation" },
    ink: { kind: "color", label: "Ink colour" },
  },
  glsl: `
vec4 fx(vec2 uv){
  vec2 o = p_thickness / u_res;
  // 3×3 neighbourhood: smooths the colour and feeds the edge detector
  vec3 avg = vec3(0.0);
  float l[9];
  for (int j = 0; j < 3; j++) for (int i = 0; i < 3; i++){
    vec3 s = src(uv + vec2(float(i - 1), float(j - 1)) * o).rgb;
    avg += s; l[j * 3 + i] = luma(s);
  }
  vec3 c = mix(src(uv).rgb, avg / 9.0, 0.6);
  float gx = (l[2] + 2.0 * l[5] + l[8]) - (l[0] + 2.0 * l[3] + l[6]);
  float gy = (l[6] + 2.0 * l[7] + l[8]) - (l[0] + 2.0 * l[1] + l[2]);
  float e = smoothstep(p_threshold * 0.6, p_threshold, length(vec2(gx, gy)));
  // bands on brightness, soft-edged, colour kept
  float y = luma(c), n = p_levels;
  float yq = (floor(y * n) + smoothstep(0.42, 0.58, fract(y * n))) / n;
  yq = mix(yq, y, 0.12);
  c = clamp(c * (yq / max(y, 0.004)), 0.0, 1.0);
  c = clamp(mix(vec3(luma(c)), c, 1.0 + p_saturation), 0.0, 1.0);
  c = mix(c, p_ink, e * p_edges);
  return vec4(c, 1.0);
}`,
});
