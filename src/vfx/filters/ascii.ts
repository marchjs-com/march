// ASCII: the picture typed out in characters. Each cell takes the brightness of its patch and shows the glyph of
// matching density from a ramp of nine, drawn from 5×5 bitmaps packed into ints in the shader (no font, no texture).
import { defineVideoFilter } from "../filter.ts";

// Bitmaps, row by row from the top, bit = row * 5 + column (the test re-encodes these and compares).
//   " "  .     :     -     +     =     *     @     #
export const ASCII_RAMP = " .:-+=*@#";
export const ASCII_GLYPHS = [0, 4194304, 131200, 14336, 145536, 459200, 4897444, 31520430, 11512810] as const;

export const ascii = defineVideoFilter({
  type: "ascii",
  label: "ASCII",
  group: "retro",
  desc: "The picture as text characters: cell size, mono, green terminal or original colours.",
  defaults: { cell: 10, color: "green", contrast: 0.3, background: 0.15 },
  params: {
    cell: { min: 6, max: 32, step: 1, unit: "px", label: "Cell size" },
    color: { kind: "choice", options: ["mono", "green", "original"], labels: ["Mono", "Green terminal", "Original"], label: "Colour" },
    contrast: { min: 0, max: 1, step: 0.01, label: "Contrast" },
    background: { min: 0, max: 1, step: 0.01, label: "Background" },
  },
  glsl: `
const int GLYPHS[9] = int[9](${ASCII_GLYPHS.join(", ")});
vec4 fx(vec2 uv){
  vec2 px = vec2(uv.x, 1.0 - uv.y) * u_res;
  vec2 cell = floor(px / p_cell);
  vec2 cuv = (cell + 0.5) * p_cell / u_res;
  cuv.y = 1.0 - cuv.y;
  vec2 h = vec2(0.25 * p_cell) / u_res;
  vec3 c = 0.25 * (src(cuv + h).rgb + src(cuv - h).rgb + src(cuv + vec2(h.x, -h.y)).rgb + src(cuv + vec2(-h.x, h.y)).rgb);
  float y = clamp((luma(c) - 0.5) * (1.0 + 1.5 * p_contrast) + 0.5, 0.0, 1.0);
  int g = GLYPHS[int(clamp(floor(y * 9.0), 0.0, 8.0))];
  // 6×6 grid per cell: a 5×5 glyph and a one-dot gap
  ivec2 b = ivec2(floor(fract(px / p_cell) * 6.0));
  float on = (b.x < 5 && b.y < 5) ? float((g >> (b.y * 5 + b.x)) & 1) : 0.0;
  vec3 fg, bg;
  if (p_color < 0.5){ fg = vec3(0.93, 0.93, 0.9); bg = vec3(0.035); }
  else if (p_color < 1.5){ fg = vec3(0.35, 1.0, 0.5) * (0.55 + 0.45 * y); bg = vec3(0.0, 0.04, 0.015); }
  else { fg = clamp(c / max(max(c.r, max(c.g, c.b)), 0.3), 0.0, 1.0); bg = vec3(0.02); }
  bg = mix(bg, (p_color > 1.5 ? c : fg) * 0.5, p_background * y * 0.5);
  return vec4(mix(bg, fg, on), 1.0);
}`,
});
