// Shared pieces of the palette filters (mood palette, brand colours): up to five colours, ordered dark → light and
// given to the shader in OKLab, and the GLSL that maps a pixel's lightness along them (a smooth gradient in OKLab, so
// the blends between colours stay clean), keeping some of its own colour and, optionally, its lightness.
import { hexToLin, linToOklab } from "../image/color.ts";

/** sRGB "#rrggbb" → OKLab [L, a, b] (march/image's colour maths). @tr sRGB rengi → OKLab. */
export function oklab(hex: string): [number, number, number] {
  const [r, g, b] = hexToLin(hex), out: [number, number, number] = [0, 0, 0];
  linToOklab(r, g, b, out);
  return out;
}

/** Uniforms of a palette: x_pal (5 × OKLab, dark → light, the last repeated) and x_n (how many). */
export function paletteUniforms(hexes: readonly string[]): Record<string, number | readonly number[]> {
  const labs = (hexes.length ? hexes : ["#000000", "#ffffff"]).slice(0, 5).map(oklab).sort((a, b) => a[0] - b[0]);
  const n = labs.length;
  while (labs.length < 5) labs.push(labs[labs.length - 1]!);
  return { x_pal: labs.flat(), x_n: n };
}
export const PALETTE_DECL = "uniform vec3 x_pal[5]; uniform float x_n;";

/** GLSL: OKLab conversions and `paletteMap(rgb)` (needs p_strength, p_chroma, p_keepLuma). */
export const PALETTE = `
vec3 toLin(vec3 c){ return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 toSrgb(vec3 c){ c = max(c, 0.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
vec3 rgb2lab(vec3 c){ c = toLin(c);
  vec3 lms = vec3(dot(c, vec3(0.4122214708, 0.5363325363, 0.0514459929)), dot(c, vec3(0.2119034982, 0.6806995451, 0.1073969566)),
    dot(c, vec3(0.0883024619, 0.2817188376, 0.6299787005)));
  lms = pow(max(lms, 0.0), vec3(1.0 / 3.0));
  return vec3(dot(lms, vec3(0.2104542553, 0.793617785, -0.0040720468)), dot(lms, vec3(1.9779984951, -2.428592205, 0.4505937099)),
    dot(lms, vec3(0.0259040371, 0.7827717662, -0.808675766))); }
vec3 lab2rgb(vec3 L){
  vec3 lms = vec3(L.x + 0.3963377774 * L.y + 0.2158037573 * L.z, L.x - 0.1055613458 * L.y - 0.0638541728 * L.z, L.x - 0.0894841775 * L.y - 1.291485548 * L.z);
  lms = lms * lms * lms;
  return toSrgb(vec3(dot(lms, vec3(4.0767416621, -3.3077115913, 0.2309699292)), dot(lms, vec3(-1.2684380046, 2.6097574011, -0.3413193965)),
    dot(lms, vec3(-0.0041960863, -0.7034186147, 1.707614701)))); }
vec3 palAt(float t){
  float n = max(x_n, 1.0), pos = clamp(t, 0.0, 1.0) * (n - 1.0);
  vec3 r = x_pal[0];
  for (int i = 0; i < 4; i++){ float f = clamp(pos - float(i), 0.0, 1.0); if (float(i) < n - 1.0) r = mix(r, x_pal[i + 1], smoothstep(0.0, 1.0, f)); }
  return r; }
vec3 paletteMap(vec3 c){
  vec3 lab = rgb2lab(clamp(c, 0.0, 1.0));
  float lo = x_pal[0].x, hi = x_pal[4].x;
  // the pixel's lightness picks its place on the palette (stretched over the palette's own range of lightness)
  vec3 m = palAt(smoothstep(0.08, 0.95, lab.x));
  m.yz += lab.yz * p_chroma;
  if (p_keepLuma > 0.5) m.x = lab.x; else m.x = mix(m.x, clamp(lab.x, lo, hi), p_chroma * 0.5);
  return mix(c, clamp(lab2rgb(m), 0.0, 1.0), p_strength); }`;
