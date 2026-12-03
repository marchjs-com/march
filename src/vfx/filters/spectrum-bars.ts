// Spectrum bars: 32 frequency bands (0–1, in the data param `bands`, low → high, e.g. from march/audio) as rounded,
// glowing bars: mirrored (low bands in the middle, growing up and down from a horizon) or circular (radiating from a
// ring, mirrored so the circle closes). Coloured by height through the palette.
// Audio: bass lifts every bar a little, mid turns the circle, treble sparkles the tips, level brightens.
import { defineVideoFilter } from "../filter.ts";
import { GEN_GLSL, REACT_DEFAULTS, blendParams, fixedArray, paletteParams, reactParams } from "../generative-kit.ts";

export const SPECTRUM_BANDS = 32;

export const spectrumBars = defineVideoFilter({
  type: "spectrum-bars",
  label: "Spectrum bars",
  group: "visualizer",
  desc: "Frequency bands as glowing bars, mirrored or around a circle.",
  animated: true,
  defaults: {
    shape: "mirrored", height: 0.6, radius: 0.2, gap: 0.3, round: 0.5, glow: 0.5, rotation: 0, center: [0.5, 0.5] as [number, number],
    bands: [] as number[],
    blend: "screen", opacity: 1, colorA: "#1fd1f9", colorB: "#b621fe", colorC: "#ffe29f", ...REACT_DEFAULTS,
  },
  params: {
    shape: { kind: "choice", options: ["mirrored", "circular"], labels: ["Mirrored", "Circular"], label: "Shape" },
    height: { min: 0.1, max: 1, step: 0.01, label: "Height" },
    radius: { min: 0.05, max: 0.45, step: 0.005, label: "Radius (circular)" },
    gap: { min: 0, max: 0.8, step: 0.01, label: "Gap" },
    round: { min: 0, max: 1, step: 0.01, label: "Rounding" },
    glow: { min: 0, max: 1, step: 0.01, label: "Glow" },
    rotation: { min: -180, max: 180, step: 1, centered: true, unit: "°", label: "Rotation" },
    center: { kind: "point", label: "Centre" },
    bands: { kind: "data", label: "Bands (32 values 0–1)" },
    ...blendParams, ...paletteParams, ...reactParams,
  },
  identity: (p) => !p.opacity,
  uniforms: {
    decl: `uniform float u_bands[${SPECTRUM_BANDS}];`,
    set: (p) => ({ u_bands: fixedArray(p.bands, SPECTRUM_BANDS, 0, 1) }),
  },
  glsl: `${GEN_GLSL}
float sbBand(int i){ return u_bands[clamp(i, 0, ${SPECTRUM_BANDS - 1})]; }
vec4 fx(vec2 uv){
  vec3 base = src(uv).rgb;
  vec2 asp = aspect();
  float N = ${SPECTRUM_BANDS}.0;
  float aa = 1.5 / u_res.y;
  float core = 0.0, glow = 0.0, tc = 0.0, tip = 0.0;
  // position along the bars (x, 0–1 over the bands) and across them (y), and the length of one band in frame heights
  float x, y, unit;
  bool ring = p_shape > 0.5;
  vec2 d = (uv - p_center) * asp;
  if (!ring) {
    // mirrored: low bands in the middle, bars grow up and down from the horizon through the centre
    x = abs(d.x) / (0.48 * asp.x);
    y = abs(d.y); unit = 0.48 * asp.x / N;
  } else {
    // circular: low bands at the bottom, mirrored left / right, bars radiate out of a ring
    float a = atan(d.x, d.y) - radians(p_rotation) - p_mid * 0.6 * sin(u_time * 0.4);
    x = abs(2.0 * fract(a / TAU) - 1.0);
    float r0 = p_radius * (1.0 + p_bass * 0.15);
    y = length(d) - r0; unit = PI * r0 / N;
  }
  float fi = x * N;
  int i0 = int(floor(fi));
  for (int k = -1; k <= 1; k++) {
    int i = i0 + k;
    if (i < 0 || i >= ${SPECTRUM_BANDS}) continue;
    float v = sbBand(i);
    float len = max(0.006, v * p_height * (ring ? 0.3 : 0.48) * (1.0 + p_bass * 0.25));
    float hw = unit * 0.5 * (1.0 - p_gap);
    // the box: mirrored bars span −len…len, circular ones 0…len outwards
    vec2 he = ring ? vec2(hw, len * 0.5) : vec2(hw, len);
    float rr = min(he.x, he.y) * p_round;
    vec2 lp = vec2((fi - float(i) - 0.5) * unit, ring ? y - len * 0.5 : y);
    float sd = sdBox(lp, he - rr) - rr;
    float c = 1.0 - smoothstep(-aa, aa, sd);
    float h = clamp(y / len, 0.0, 1.0);
    if (c > core) { core = c; tc = h * (0.35 + 0.65 * v); tip = smoothstep(0.8, 1.0, h); }
    glow = max(glow, exp(-max(sd, 0.0) / (0.006 + 0.03 * p_glow)) * p_glow * (0.4 + 0.6 * v));
  }
  vec3 col = gPal(tc);
  vec3 layer = col * core + gPal(0.5) * glow * 0.6 * (1.0 - core);
  layer += p_colorC * tip * core * p_treble * 0.6 * (0.6 + 0.4 * sin(u_time * 9.0));
  layer *= 1.0 + p_level * 0.7;
  return vec4(gBlend(base, layer), 1.0);
}`,
});
