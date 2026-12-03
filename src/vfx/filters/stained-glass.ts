// Stained glass: the picture cut into irregular glass pieces (Voronoi cells), each one the average colour of the
// picture under it, made richer, with a ripple of uneven glass; dark lead lines between the pieces and light glowing
// through, strongest in each piece's middle.
import { defineVideoFilter } from "../filter.ts";

export const stainedGlass = defineVideoFilter({
  type: "stained-glass",
  label: "Stained glass",
  group: "artistic",
  desc: "Glass pieces in the picture's colours, dark lead lines between them and light glowing through.",
  defaults: { size: 0.06, irregular: 0.85, lead: 0.4, glow: 0.5, vivid: 0.35 },
  params: {
    size: { min: 0.015, max: 0.2, step: 0.005, label: "Piece size" },
    irregular: { min: 0, max: 1, step: 0.01, label: "Irregularity" },
    lead: { min: 0, max: 1, step: 0.01, label: "Lead width" },
    glow: { min: 0, max: 1, step: 0.01 },
    vivid: { min: 0, max: 1, step: 0.01, label: "Vividness" },
  },
  glsl: `
vec2 feat(vec2 g){ vec2 h = vec2(hash(g + 0.37), hash(g + 17.91)); return 0.5 + (h - 0.5) * p_irregular; }
vec4 fx(vec2 uv){
  vec2 asp = aspect(), p = uv * asp / p_size, n = floor(p), f = p - n;
  // nearest piece centre, then the distance to the nearest border (bisector distances)
  vec2 mg = vec2(0.0), mr = vec2(0.0); float md = 8.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++){
    vec2 g = vec2(float(i), float(j)), r = g + feat(n + g) - f; float d = dot(r, r);
    if (d < md){ md = d; mr = r; mg = g; } }
  float bd = 8.0;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++){
    vec2 g = mg + vec2(float(i), float(j)), r = g + feat(n + g) - f;
    if (dot(mr - r, mr - r) > 1e-5) bd = min(bd, dot(0.5 * (mr + r), normalize(r - mr))); }
  // the piece's colour: the picture averaged over a few points around its centre
  vec2 cuv = (n + mg + feat(n + mg)) * p_size / asp;
  vec3 c = vec3(0.0);
  for (int k = 0; k < 7; k++){ float a = float(k) * 2.3999632; vec2 o = vec2(cos(a), sin(a)) * sqrt(float(k) / 7.0) * 0.32 * p_size / asp;
    c += src(clamp(cuv + o, 0.0, 1.0)).rgb; }
  c /= 7.0;
  vec3 h = rgb2hsv(c); h.y = clamp(h.y * (1.0 + p_vivid * 0.9) + p_vivid * 0.08, 0.0, 1.0); c = hsv2rgb(h);
  // uneven glass and light through it (brighter in the middle of each piece)
  float ripple = fbm(p * 2.6 + n * 3.1) - 0.5;
  float centre = 1.0 - clamp(sqrt(md) / 0.75, 0.0, 1.0);
  c *= 0.82 + ripple * 0.22 + p_glow * (0.35 * centre * centre + 0.08);
  c += p_glow * 0.12 * c * c * centre;
  // lead: dark, a soft highlight down its middle
  float w = 0.02 + p_lead * 0.1, aa = 0.75 / (u_res.y * p_size);
  float leadM = 1.0 - smoothstep(w - aa, w + aa, bd);
  vec3 leadC = vec3(0.07, 0.07, 0.08) + 0.1 * (1.0 - smoothstep(0.0, w, bd));
  return vec4(clamp(mix(c, leadC, leadM), 0.0, 1.0), 1.0);
}`,
});
