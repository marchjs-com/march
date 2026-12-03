// Stabilize: moves, turns and zooms the frame by a correction (dx, dy as a fraction of the frame, y down; rotate in
// degrees, clockwise; zoom ≥ 1 crops the moving edges away). The values come from stabilizer() in march/vfx/stabilize,
// which estimates the camera shake and writes them into this filter's params every frame.
import { defineVideoFilter } from "../filter.ts";

export const stabilize = defineVideoFilter({
  type: "stabilize",
  label: "Stabilize",
  group: "camera",
  desc: "Shifts, turns and crops each frame to cancel camera shake (driven by stabilizer()).",
  defaults: { dx: 0, dy: 0, rotate: 0, zoom: 1, strength: 1 },
  params: {
    dx: { min: -0.2, max: 0.2, step: 0.001, centered: true, label: "Shift x" },
    dy: { min: -0.2, max: 0.2, step: 0.001, centered: true, label: "Shift y" },
    rotate: { min: -10, max: 10, step: 0.05, centered: true, unit: "°", label: "Turn" },
    zoom: { min: 1, max: 1.5, step: 0.005, label: "Crop zoom" },
    strength: { min: 0, max: 1, step: 0.01, label: "Strength" },
  },
  identity: (p) => !p.strength || (!p.dx && !p.dy && !p.rotate && p.zoom === 1),
  glsl: `
vec4 fx(vec2 uv){
  vec2 a = aspect();
  float z = mix(1.0, max(p_zoom, 0.01), p_strength);
  vec2 p = (uv - 0.5) * a;
  p -= vec2(p_dx, -p_dy) * a * p_strength;
  p /= z;
  p = rot(p, p_rotate * PI / 180.0 * p_strength);
  return src(p / a + 0.5);
}`,
});
