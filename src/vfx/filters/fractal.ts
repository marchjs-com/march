// Fractal: an endless, slowly turning journey through a Julia set (its constant gliding around the edge of the
// Mandelbrot set, so the shape keeps morphing) or a zoom into the Mandelbrot set's seahorse valley and back out (in
// and out in log space, within float precision). Smooth (continuous) escape colouring through the palette.
// Audio: bass pulses the zoom / bends the Julia constant, mid turns, treble runs the colours, level brightens.
import { defineVideoFilter } from "../filter.ts";
import { GEN_GLSL, REACT_DEFAULTS, blendParams, paletteParams, reactParams } from "../generative-kit.ts";

export const fractal = defineVideoFilter({
  type: "fractal",
  label: "Fractal",
  group: "generative",
  desc: "A morphing Julia set or a slow Mandelbrot zoom with smooth colouring.",
  animated: true,
  defaults: {
    kind: "julia", speed: 0.5, zoom: 1, depth: 0.7, spin: 0.2, bands: 1,
    blend: "replace", opacity: 1, colorA: "#0a0618", colorB: "#6a3cff", colorC: "#ffb36b", ...REACT_DEFAULTS,
  },
  params: {
    kind: { kind: "choice", options: ["julia", "mandelbrot"], labels: ["Julia", "Mandelbrot zoom"], label: "Fractal" },
    speed: { min: 0, max: 2, step: 0.01, label: "Speed" },
    zoom: { min: 0.5, max: 3, step: 0.01, label: "Zoom" },
    depth: { min: 0, max: 1, step: 0.01, label: "Zoom depth" },
    spin: { min: -1, max: 1, step: 0.01, centered: true, label: "Rotation" },
    bands: { min: 0.2, max: 3, step: 0.01, label: "Colour bands" },
    ...blendParams, ...paletteParams, ...reactParams,
  },
  identity: (p) => !p.opacity,
  glsl: `${GEN_GLSL}
vec4 fx(vec2 uv){
  vec3 base = src(uv).rgb;
  float t = u_time * p_speed;
  vec2 p = (uv - 0.5) * aspect() * 2.0;
  p = rot(p, t * 0.12 * p_spin + p_mid * 0.5 * sin(u_time * 0.45));
  vec2 z, c;
  if (p_kind < 0.5) {
    // the constant glides along a circle just inside the main cardioid's edge: always a rich, connected-ish set
    float a = t * 0.11 + 1.2;
    c = (0.7885 + p_bass * 0.025 * sin(u_time * 5.0)) * vec2(cos(a), sin(a));
    z = p * 1.15 / (p_zoom * (1.0 + p_bass * 0.15));
  } else {
    float lz = (0.5 - 0.5 * cos(t * 0.05)) * 9.0 * p_depth + p_bass * 0.4;
    c = vec2(-0.743643887, 0.131825904) + p * 1.4 / (p_zoom * exp(lz));
    z = vec2(0.0);
  }
  float n = 0.0, m2 = 0.0;
  for (int i = 0; i < 128; i++) {
    z = vec2(z.x * z.x - z.y * z.y, 2.0 * z.x * z.y) + c;
    m2 = dot(z, z);
    if (m2 > 256.0) break;
    n += 1.0;
  }
  vec3 layer;
  if (m2 <= 256.0) {
    // inside: a dark, softly lit interior
    layer = p_colorA * (0.6 + 0.4 * clamp(m2, 0.0, 1.0));
  } else {
    float sm = n - log2(log2(m2)) + 4.0;
    float k = sm * 0.035 * p_bands + t * 0.04 + p_treble * 0.25 * sin(u_time * 2.0 + sm * 0.2);
    layer = gPalLoop(k) * (0.35 + 0.65 * smoothstep(0.0, 18.0, sm));
  }
  layer *= 1.0 + p_level * 0.7;
  return vec4(gBlend(base, layer), 1.0);
}`,
});
