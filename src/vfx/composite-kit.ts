// Shared pieces of the compositing filters (chroma / luma key, blur fill, background): a separable Gaussian blur run
// over a few low-resolution passes, cover-fit sampling of a second input, and the key filters' background choice.
import type { FilterContext, FilterPass, VideoParam } from "./filter.ts";

/** GLSL: the uv that cover-fits a texture of size `ts` into a box of aspect `a` (crops, never stretches). */
export const COVER = `
vec2 coverUV(vec2 uv, vec2 ts, float a){ float ta = ts.x / max(ts.y, 1.0);
  vec2 s = a > ta ? vec2(1.0, ta / a) : vec2(a / ta, 1.0); return (uv - 0.5) * s + 0.5; }`;

/**
 * Passes of a separable Gaussian blur (horizontal, vertical, `rounds` times) at `scale` of the frame. `radius` is a GLSL
 * expression in frame heights; `pre` may define `vec4 pre(vec2 uv)`, read by the first pass instead of `src` (weighting,
 * zooming, a second input). The last pass of the filter then reads the blurred picture with `src()`.
 */
export function blurPasses(radius: string, o: { pre?: string; rounds?: number; scale?: number } = {}): FilterPass[] {
  const rounds = o.rounds ?? 2, scale = o.scale ?? 0.25, out: FilterPass[] = [];
  for (let i = 0; i < rounds * 2; i++) {
    const s = i === 0 && o.pre ? "pre" : "src";
    const dir = i % 2 ? "vec2(0.0, 1.0)" : "vec2(u_res.y / u_res.x, 0.0)";
    out.push({
      scale,
      glsl: `${i === 0 && o.pre ? o.pre : ""}
vec4 fx(vec2 uv){ vec2 d = ${dir} * (${radius}) / 3.2307692;
  return ${s}(uv) * 0.2270270 + (${s}(uv + d * 1.3846154) + ${s}(uv - d * 1.3846154)) * 0.3162162
    + (${s}(uv + d * 3.2307692) + ${s}(uv - d * 3.2307692)) * 0.0702703; }`,
    });
  }
  return out;
}

/** Params of a key's background (transparent | a named input | a blur of the kept picture | a colour). */
export interface KeyBackParams { bg: "transparent" | "input" | "blur" | "color"; background: string; color: string; bgBlur: number }
export const KEY_BACK_DEFAULTS: KeyBackParams = { bg: "transparent", background: "background", color: "#101418", bgBlur: 0.5 };
export const KEY_BACK_PARAMS: { readonly [K in keyof KeyBackParams]: VideoParam } = {
  bg: { kind: "choice", options: ["transparent", "input", "blur", "color"], labels: ["Transparent", "Input", "Blur", "Colour"], label: "Background" },
  background: { kind: "text", label: "Background input" },
  color: { kind: "color", label: "Background colour" },
  bgBlur: { min: 0, max: 1, step: 0.01, label: "Background blur" },
};
export const keyBackUniforms = {
  decl: "uniform float x_hasbg;",
  set: (p: KeyBackParams, ctx: FilterContext): Record<string, number> => ({ x_hasbg: p.bg === "input" && ctx.input(p.background || "background") ? 1 : 0 }),
};
export const keyBackTextures = {
  background: (p: KeyBackParams, ctx: FilterContext) => (p.bg === "input" ? ctx.input(p.background || "background") : null),
};
/** The first blur pass of a key: only kept pixels count (premultiplied by the key's alpha), so the blur has no screen colour. */
export const KEY_PRE = `vec4 pre(vec2 uv){ vec3 c = src(uv).rgb; float a = keyAlpha(c); return vec4(c * a, a); }`;
/** GLSL (needs keyAlpha, COVER, t_background): `keyed(uv, fg, a)` puts the kept picture over the chosen background. */
export const KEY_BACK = `
vec3 keyBack(vec2 uv){
  if (p_bg > 2.5) return p_color;
  if (p_bg > 1.5){ vec4 b = src(uv); return mix(p_color, b.rgb / max(b.a, 1e-3), smoothstep(0.0, 0.08, b.a)); }
  return texture(t_background, coverUV(uv, vec2(textureSize(t_background, 0)), u_res.x / u_res.y)).rgb;
}
vec4 keyed(vec2 uv, vec3 fg, float a){
  if (p_bg < 0.5 || (p_bg < 1.5 && x_hasbg < 0.5)) return vec4(fg, a);
  return vec4(mix(keyBack(uv), fg, a), 1.0);
}`;
/** Alpha of a key smoothed over five taps (softer, less stair-stepped edges). */
export const KEY_ALPHA5 = `
float keyAlpha5(vec2 uv){ vec2 e = 0.75 / u_res, f = vec2(e.x, -e.y);
  return keyAlpha(orig(uv).rgb) * 0.5 + (keyAlpha(orig(uv + e).rgb) + keyAlpha(orig(uv - e).rgb) + keyAlpha(orig(uv + f).rgb) + keyAlpha(orig(uv - f).rgb)) * 0.125; }`;
