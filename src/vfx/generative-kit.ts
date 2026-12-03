// Shared pieces of the generative and visualizer filters (flow-field, reaction-diffusion, fractal, voronoi,
// noise-texture, waveform-ring, spectrum-bars, warp): how the layer sits over the input (blend + opacity), the
// three-colour palette and the audio inputs (bass, mid, treble, level: 0–1, fed each frame by the app, nothing extra
// at 0).
import type { ChoiceParam, ColorParam, NumberParam } from "./filter.ts";
import { clamp } from "../core/util.ts";

/** How a generated layer sits over the input. @tr Üretilen katmanın girdinin üstüne nasıl bindiği. */
export const BLENDS = ["replace", "screen", "overlay", "multiply"] as const;
export type Blend = (typeof BLENDS)[number];

export const blendParams: { blend: ChoiceParam; opacity: NumberParam } = {
  blend: { kind: "choice", options: BLENDS, labels: ["Replace", "Screen", "Overlay", "Multiply"], label: "Blend" },
  opacity: { min: 0, max: 1, step: 0.01, label: "Opacity" },
};
export const paletteParams: { colorA: ColorParam; colorB: ColorParam; colorC: ColorParam } = {
  colorA: { kind: "color", label: "Colour A" },
  colorB: { kind: "color", label: "Colour B" },
  colorC: { kind: "color", label: "Colour C" },
};
/** The audio inputs every generative / visualizer filter has. @tr Her üretken / görselleştirici süzgecin ses girdileri. */
export const REACT_KEYS = ["bass", "mid", "treble", "level"] as const;
export type ReactKey = (typeof REACT_KEYS)[number];
export const reactParams: Record<ReactKey, NumberParam> = {
  bass: { min: 0, max: 1, step: 0.01, label: "Bass" },
  mid: { min: 0, max: 1, step: 0.01, label: "Mid" },
  treble: { min: 0, max: 1, step: 0.01, label: "Treble" },
  level: { min: 0, max: 1, step: 0.01, label: "Level" },
};
export const REACT_DEFAULTS = { bass: 0, mid: 0, treble: 0, level: 0 };

/** GLSL: palette (A → B → C, and a loop A → B → C → A) and the blend of the layer over the input. */
export const GEN_GLSL = `
vec3 gPal(float t){ t = clamp(t, 0.0, 1.0);
  return t < 0.5 ? mix(p_colorA, p_colorB, smoothstep(0.0, 1.0, t * 2.0)) : mix(p_colorB, p_colorC, smoothstep(0.0, 1.0, t * 2.0 - 1.0)); }
vec3 gPalLoop(float t){ t = fract(t) * 3.0;
  if (t < 1.0) return mix(p_colorA, p_colorB, smoothstep(0.0, 1.0, t));
  if (t < 2.0) return mix(p_colorB, p_colorC, smoothstep(0.0, 1.0, t - 1.0));
  return mix(p_colorC, p_colorA, smoothstep(0.0, 1.0, t - 2.0)); }
vec3 gBlend(vec3 base, vec3 layer){
  layer = clamp(layer, 0.0, 1.0);
  vec3 r = p_blend < 0.5 ? layer : p_blend < 1.5 ? screen(base, layer) : p_blend < 2.5 ? overlay(base, layer) : base * layer;
  return mix(base, r, p_opacity); }
`;

/** Pad / trim a data array to n finite numbers (uniform arrays). @tr Bir veri dizisini n sayıya tamamla / kırp. */
export function fixedArray(v: unknown, n: number, lo = -1, hi = 1): number[] {
  const a = Array.isArray(v) ? v : [];
  const out = new Array<number>(n);
  for (let i = 0; i < n; i++) { const x = Number(a[i]); out[i] = Number.isFinite(x) ? clamp(x, lo, hi) : 0; }
  return out;
}
