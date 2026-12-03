// Pixel dissolve: the picture breaks into ever coarser blocks (in power-of-two steps, so the grids nest), the blocks
// switch to the incoming clip in random order, then it sharpens back.
import { defineTransition } from "./shared.ts";

export const pixelDissolve = defineTransition({
  type: "pixel-dissolve",
  label: "Pixel dissolve",
  desc: "Pixelate out, swap blocks in random order, pixelate back in.",
  defaults: { size: 0.05, pixelate: 1, spread: 0.6, ease: "linear" },
  params: {
    size: { min: 0.01, max: 0.15, step: 0.005, label: "Block size" },
    pixelate: { min: 0, max: 1, step: 0.01 },
    spread: { min: 0.05, max: 1, step: 0.01, label: "Dissolve spread" },
  },
  glsl: `
vec4 trans(vec2 uv, float t){
  t = clamp(t, 0.0, 1.0);
  float cell = max(2.0, p_size * u_res.y);
  vec2 pix = uv * u_res;
  vec2 id = floor(pix / cell);
  float w = 1.0 - abs(2.0 * t - 1.0);
  float lv = floor((1.0 - w * p_pixelate) * 6.0);
  vec2 q = uv;
  if (lv < 6.0) {
    float s = max(1.0, cell / exp2(lv));
    q = (floor(pix / s) + 0.5) * s / u_res;
  }
  float h = 0.5 - 0.5 * p_spread;
  float sw = step(hash(id + 0.37), smoothstep(h, 1.0 - h, t));
  return vec4(mix(src(q).rgb, to(q).rgb, sw), 1.0);
}`,
});
