// Colour match: give a clip the look of a reference (another clip, a still) by Reinhard colour transfer in OKLab:
// each channel is shifted and scaled so the clip's mean and spread become the reference's.
//   const ref = colorStats(refFx.sample(64, 36)!), clip = colorStats(fx.sample(64, 36)!);
//   colorMatch({ reference: ref, source: clip, strength: 0.8 })
// Stats are computed on the CPU from small samples (colorStats) and passed as data params: compute the clip's once per
// shot (after a `sceneDetector` cut), not every frame, or the transfer would chase the picture.
import { defineVideoFilter } from "../filter.ts";

/** Mean and standard deviation of a picture in OKLab [L, a, b]. @tr Bir resmin OKLab ortalaması ve sapması. */
export interface ColorStats { mean: [number, number, number]; std: [number, number, number] }

const LIN = new Float32Array(256);
for (let i = 0; i < 256; i++) { const c = i / 255; LIN[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }

/** OKLab of a linear sRGB colour. @tr Doğrusal sRGB bir rengin OKLab değeri. */
export function oklab(r: number, g: number, b: number): [number, number, number] {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** OKLab mean and std of RGBA bytes (sRGB), e.g. from `videoFx().sample(64, 36)`. @tr RGBA baytlarının OKLab ortalaması ve sapması. */
export function colorStats(rgba: ArrayLike<number>): ColorStats {
  const n = Math.floor(rgba.length / 4);
  let s0 = 0, s1 = 0, s2 = 0, q0 = 0, q1 = 0, q2 = 0;
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    const [L, a, b] = oklab(LIN[rgba[o]! & 255]!, LIN[rgba[o + 1]! & 255]!, LIN[rgba[o + 2]! & 255]!);
    s0 += L; s1 += a; s2 += b; q0 += L * L; q1 += a * a; q2 += b * b;
  }
  const d = Math.max(1, n);
  const mean: [number, number, number] = [s0 / d, s1 / d, s2 / d];
  const sd = (q: number, m: number): number => Math.sqrt(Math.max(0, q / d - m * m));
  return { mean, std: [sd(q0, mean[0]), sd(q1, mean[1]), sd(q2, mean[2])] };
}

const vec = (v: readonly number[] | undefined, def: number): number[] => [v?.[0] ?? def, v?.[1] ?? def, v?.[2] ?? def];

export const colorMatch = defineVideoFilter({
  type: "color-match",
  label: "Colour match",
  group: "color",
  desc: "Match the clip's colours to a reference look (mean and contrast in OKLab).",
  defaults: { reference: null as ColorStats | null, source: null as ColorStats | null, strength: 1, luminance: 1 },
  params: {
    reference: { kind: "data" },
    source: { kind: "data" },
    strength: { min: 0, max: 1, step: 0.01 },
    luminance: { min: 0, max: 1, step: 0.01, label: "Match brightness" },
  },
  identity: (p) => !p.reference || !p.source || !p.strength,
  uniforms: {
    decl: "uniform vec3 u_srcMean; uniform vec3 u_srcStd; uniform vec3 u_refMean; uniform vec3 u_refStd;",
    set: (p) => ({
      u_srcMean: vec(p.source?.mean, 0), u_srcStd: vec(p.source?.std, 1),
      u_refMean: vec(p.reference?.mean, 0), u_refStd: vec(p.reference?.std, 1),
    }),
  },
  glsl: `
vec3 cm_lin(vec3 c){ return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 cm_enc(vec3 c){ c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
vec3 cm_cbrt(vec3 x){ return sign(x) * pow(abs(x), vec3(1.0 / 3.0)); }
vec3 cm_toLab(vec3 c){
  vec3 lms = cm_cbrt(vec3(dot(c, vec3(0.4122214708, 0.5363325363, 0.0514459929)),
                          dot(c, vec3(0.2119034982, 0.6806995451, 0.1073969566)),
                          dot(c, vec3(0.0883024619, 0.2817188376, 0.6299787005))));
  return vec3(dot(lms, vec3(0.2104542553, 0.7936177850, -0.0040720468)),
              dot(lms, vec3(1.9779984951, -2.4285922050, 0.4505937099)),
              dot(lms, vec3(0.0259040371, 0.7827717662, -0.8086757660)));
}
vec3 cm_fromLab(vec3 c){
  vec3 lms = vec3(dot(c, vec3(1.0, 0.3963377774, 0.2158037573)),
                  dot(c, vec3(1.0, -0.1055613458, -0.0638541728)),
                  dot(c, vec3(1.0, -0.0894841775, -1.2914855480)));
  lms = lms * lms * lms;
  return vec3(dot(lms, vec3(4.0767416621, -3.3077115913, 0.2309699292)),
              dot(lms, vec3(-1.2684380046, 2.6097574011, -0.3413193965)),
              dot(lms, vec3(-0.0041960863, -0.7034186147, 1.7076147010)));
}
vec4 fx(vec2 uv){
  vec4 s = src(uv);
  vec3 lab = cm_toLab(cm_lin(clamp(s.rgb, 0.0, 1.0)));
  vec3 ratio = clamp(u_refStd / max(u_srcStd, vec3(1e-4)), 0.25, 4.0);
  vec3 m = (lab - u_srcMean) * ratio + u_refMean;
  m.x = mix(lab.x, m.x, p_luminance);
  return vec4(cm_enc(cm_fromLab(mix(lab, m, p_strength))), s.a);
}`,
});
