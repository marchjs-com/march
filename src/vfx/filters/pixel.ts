// Pixel: pixel art — the picture in big square blocks, each channel cut to a few levels, an ordered (Bayer 8×8)
// dither between them, and a dark outline on the dark side of edges like a hand-drawn sprite.
import { defineVideoFilter } from "../filter.ts";

export const pixel = defineVideoFilter({
  type: "pixel",
  label: "Pixel Art",
  group: "retro",
  desc: "Pixel art: big blocks, a reduced palette, ordered dithering and sprite outlines.",
  defaults: { size: 8, colors: 6, dither: 0.6, outline: 0.35 },
  params: {
    size: { min: 2, max: 32, step: 1, unit: "px", label: "Block size" },
    colors: { min: 2, max: 16, step: 1, label: "Levels per channel" },
    dither: { min: 0, max: 1, step: 0.01, label: "Dithering" },
    outline: { min: 0, max: 1, step: 0.01, label: "Outline" },
  },
  glsl: `
float bayer2(vec2 a){ a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
float bayer8(vec2 a){ return bayer2(0.25 * a) * 0.0625 + bayer2(0.5 * a) * 0.25 + bayer2(a); }
vec3 block(vec2 cell){
  vec2 b = vec2(p_size) / u_res;
  vec2 c = (cell + 0.5) * b;
  return 0.25 * (src(c + b * vec2(-0.25, -0.25)).rgb + src(c + b * vec2(0.25, -0.25)).rgb
    + src(c + b * vec2(-0.25, 0.25)).rgb + src(c + b * vec2(0.25, 0.25)).rgb);
}
vec4 fx(vec2 uv){
  vec2 cell = floor(uv * u_res / p_size);
  vec3 c = block(cell);
  float y = luma(c);
  // sprite outline: this block is clearly darker than a neighbour
  float nb = max(max(luma(block(cell + vec2(1.0, 0.0))), luma(block(cell - vec2(1.0, 0.0)))),
    max(luma(block(cell + vec2(0.0, 1.0))), luma(block(cell - vec2(0.0, 1.0)))));
  float edge = smoothstep(0.12, 0.28, nb - y) * p_outline;
  // palette: levels per channel with an ordered dither
  float L = p_colors - 1.0;
  float th = (bayer8(cell) + 1.0 / 128.0 - 0.5) * p_dither;
  c = clamp(floor(c * L + 0.5 + th) / L, 0.0, 1.0);
  c = mix(c, c * 0.18, edge);
  return vec4(c, 1.0);
}`,
});
