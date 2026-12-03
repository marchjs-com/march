// LUT: apply a 3D colour lookup table (a grade, a film emulation, a .cube from a colourist) with an intensity.
// The table is the march/image Lut3D shape: N³ linear RGB triples, red fastest, indexed by the sRGB-encoded input.
// It is uploaded once per table as a 2D strip (N blue slices of N×N side by side: width N·N, height N) and looked up
// with two bilinear samples (the hardware blends red and green) mixed across the two nearest blue slices.
import { defineVideoFilter } from "../filter.ts";

/** A 3D LUT (march/image's Lut3D shape). @tr 3B renk tablosu (march/image'in Lut3D biçimi). */
export interface Lut3D {
  /** Points per axis (N). */
  readonly size: number;
  /** N³ × 3 linear RGB values, red fastest, then green, then blue. */
  readonly data: ArrayLike<number>;
}

const enc = (v: number): number => {
  const x = v <= 0 ? 0 : v >= 1 ? 1 : v;
  return Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055));
};

/**
 * The strip a LUT uploads as: RGBA8 pixels, width N·N, height N, rows top-down as an image (the renderer flips on
 * upload, so the top row holds the highest green). Texel (b·N + r, g) holds the sRGB-encoded output of input (r, g, b).
 * @tr Bir LUT'un doku şeridi (RGBA8, genişlik N·N, yükseklik N).
 */
export function lutStrip(lut: Lut3D): Uint8ClampedArray<ArrayBuffer> {
  const n = Math.max(2, Math.floor(lut.size)), w = n * n;
  const out = new Uint8ClampedArray(w * n * 4);
  const d = lut.data;
  for (let b = 0; b < n; b++) for (let g = 0; g < n; g++) for (let r = 0; r < n; r++) {
    const s = ((b * n + g) * n + r) * 3;
    const o = ((n - 1 - g) * w + b * n + r) * 4;
    out[o] = enc(d[s] ?? 0); out[o + 1] = enc(d[s + 1] ?? 0); out[o + 2] = enc(d[s + 2] ?? 0); out[o + 3] = 255;
  }
  return out;
}

// one strip per table; marked `complete` so the renderer treats it as a still image and uploads it only once
const strips = new WeakMap<Lut3D, ImageData>();
function stripOf(lut: Lut3D): ImageData | null {
  let im = strips.get(lut);
  if (!im) {
    if (typeof ImageData === "undefined") return null;
    const n = Math.max(2, Math.floor(lut.size));
    im = Object.assign(new ImageData(lutStrip(lut), n * n, n), { complete: true });
    strips.set(lut, im);
  }
  return im;
}

export const lut = defineVideoFilter({
  type: "lut",
  label: "LUT",
  group: "color",
  desc: "Apply a 3D colour lookup table (a grade or film look) with an intensity.",
  defaults: { lut: null as Lut3D | null, intensity: 1 },
  params: {
    lut: { kind: "data" },
    intensity: { min: 0, max: 1, step: 0.01 },
  },
  identity: (p) => !p.lut || !p.intensity,
  uniforms: {
    decl: "uniform float u_lutN;",
    set: (p) => ({ u_lutN: Math.max(2, Math.floor(p.lut?.size ?? 2)) }),
  },
  textures: { lut: (p) => (p.lut ? stripOf(p.lut) : null) },
  glsl: `
vec4 fx(vec2 uv){
  vec4 s = src(uv);
  vec3 c = clamp(s.rgb, 0.0, 1.0);
  float n = u_lutN, n1 = n - 1.0;
  float b = c.b * n1, b0 = floor(b), b1 = min(b0 + 1.0, n1);
  float x = c.r * n1 + 0.5, y = (c.g * n1 + 0.5) / n;
  vec3 l0 = texture(t_lut, vec2((b0 * n + x) / (n * n), y)).rgb;
  vec3 l1 = texture(t_lut, vec2((b1 * n + x) / (n * n), y)).rgb;
  return vec4(mix(s.rgb, mix(l0, l1, b - b0), p_intensity), s.a);
}`,
});
