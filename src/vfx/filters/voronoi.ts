// Voronoi: drifting cells like stained glass or a living tissue, their borders glowing. Each cell is filled from the
// palette (or with the input's colour at its centre: a moving mosaic), shaded towards its edge; the border is the
// exact distance to the shared edge, so the glow stays even at any size. Audio: bass swells the glow, mid quickens the
// drift, treble lights random cells, level brightens.
import { defineVideoFilter } from "../filter.ts";
import { GEN_GLSL, REACT_DEFAULTS, blendParams, paletteParams, reactParams } from "../generative-kit.ts";

export const voronoi = defineVideoFilter({
  type: "voronoi",
  label: "Voronoi cells",
  group: "generative",
  desc: "Drifting cells with glowing borders, filled from the palette or the picture.",
  animated: true,
  defaults: {
    scale: 7, speed: 0.5, edge: 0.5, glow: 0.6, fill: "palette",
    blend: "replace", opacity: 1, colorA: "#0f1626", colorB: "#25507a", colorC: "#7ff6ff", ...REACT_DEFAULTS,
  },
  params: {
    scale: { min: 2, max: 24, step: 0.1, label: "Cells" },
    speed: { min: 0, max: 2, step: 0.01, label: "Drift" },
    edge: { min: 0, max: 1, step: 0.01, label: "Border" },
    glow: { min: 0, max: 1, step: 0.01, label: "Glow" },
    fill: { kind: "choice", options: ["palette", "input"], labels: ["Palette", "Picture (mosaic)"], label: "Fill" },
    ...blendParams, ...paletteParams, ...reactParams,
  },
  identity: (p) => !p.opacity,
  glsl: `${GEN_GLSL}
vec2 vrPoint(vec2 cell, float t){ vec2 h = vec2(hash(cell), hash(cell + 17.31)); return 0.5 + 0.42 * sin(t + TAU * h); }
vec4 fx(vec2 uv){
  vec3 base = src(uv).rgb;
  vec2 asp = aspect();
  vec2 P = uv * asp * p_scale;
  float t = u_time * p_speed * (1.0 + p_mid * 2.0);
  vec2 ip = floor(P), fp = fract(P);
  // nearest centre
  vec2 mg = vec2(0.0), mr = vec2(0.0); float d1 = 8.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(float(i), float(j)), r = g + vrPoint(ip + g, t) - fp;
    float d = dot(r, r);
    if (d < d1) { d1 = d; mr = r; mg = g; }
  }
  // distance to the nearest border (towards each neighbour's bisector)
  float md = 8.0;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
    vec2 g = mg + vec2(float(i), float(j)), r = g + vrPoint(ip + g, t) - fp;
    if (dot(mr - r, mr - r) > 1e-5) md = min(md, dot(0.5 * (mr + r), normalize(r - mr)));
  }
  vec2 id = ip + mg;
  float h = hash(id + 0.37);
  vec3 fillc = p_fill > 0.5 ? src((id + vrPoint(id, t)) / (asp * p_scale)).rgb : mix(p_colorA, p_colorB, h * h);
  // a soft dome inside each cell
  fillc *= 0.75 + 0.35 * smoothstep(0.0, 0.35, md);
  // treble: random cells light up (smoothly, a few times a second at most)
  float tw = sin(PI * fract(u_time * 0.8 + h * 5.0));
  fillc += p_colorC * p_treble * 0.45 * step(0.82, hash(id + floor(u_time * 0.8 + h * 5.0))) * tw * tw;
  float px = 1.0 / (u_res.y) * asp.y * p_scale;
  float w = mix(0.004, 0.06, p_edge) * (1.0 + p_bass * 1.5);
  float line = 1.0 - smoothstep(w, w + px * 1.5, md);
  float glow = exp(-md / (0.03 + 0.12 * p_glow) ) * p_glow * (0.6 + p_bass * 0.8);
  vec3 layer = mix(fillc, p_colorC, line) + p_colorC * glow * 0.6;
  layer *= 1.0 + p_level * 0.6;
  return vec4(gBlend(base, layer), 1.0);
}`,
});
