// Luma key: keeps the picture between a low and a high brightness (removes a black or white backdrop, isolates
// highlights), with a soft edge, inversion and the same backgrounds as the chroma key.
import { defineVideoFilter } from "../filter.ts";
import { blurPasses, COVER, KEY_ALPHA5, KEY_BACK, KEY_BACK_DEFAULTS, KEY_BACK_PARAMS, KEY_PRE, keyBackTextures, keyBackUniforms } from "../composite-kit.ts";

const HEAD = `
float keyAlpha(vec3 c){ float y = luma(c), s = max(p_softness * 0.5, 0.002);
  float a = smoothstep(p_low - s, p_low, y) * (1.0 - smoothstep(p_high, p_high + s, y));
  return p_invert > 0.5 ? 1.0 - a : a; }`;

export const lumaKey = defineVideoFilter({
  type: "luma-key",
  label: "Luma key",
  group: "composite",
  desc: "Keeps the picture between two brightness levels (removes a black or white backdrop) over a background.",
  defaults: { low: 0.1, high: 1, softness: 0.15, invert: false, ...KEY_BACK_DEFAULTS },
  params: {
    low: { min: 0, max: 1, step: 0.01, label: "Low threshold" },
    high: { min: 0, max: 1, step: 0.01, label: "High threshold" },
    softness: { min: 0, max: 1, step: 0.01, label: "Edge softness" },
    invert: { kind: "bool" },
    ...KEY_BACK_PARAMS,
  },
  identity: (p) => p.low <= 0 && p.high >= 1 && !p.invert,
  uniforms: keyBackUniforms,
  textures: keyBackTextures,
  passes: [
    ...blurPasses("p_bgBlur * 0.08", { pre: HEAD + KEY_PRE }),
    { glsl: `${HEAD}${COVER}${KEY_BACK}${KEY_ALPHA5}
vec4 fx(vec2 uv){ return keyed(uv, orig(uv).rgb, keyAlpha5(uv)); }` },
  ],
});
