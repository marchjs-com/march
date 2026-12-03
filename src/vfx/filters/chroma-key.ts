// Chroma key: removes a screen colour (green, blue, any) by its distance in CbCr, with a soft edge, spill removal
// (the screen's cast on hair and edges) and a background: transparent, a named input, a blur of the subject, a colour.
import { defineVideoFilter } from "../filter.ts";
import { blurPasses, COVER, KEY_ALPHA5, KEY_BACK, KEY_BACK_DEFAULTS, KEY_BACK_PARAMS, KEY_PRE, keyBackTextures, keyBackUniforms } from "../composite-kit.ts";

const HEAD = `
vec2 cbcr(vec3 c){ float y = dot(c, vec3(0.299, 0.587, 0.114)); return vec2((c.b - y) * 0.564, (c.r - y) * 0.713); }
float keyAlpha(vec3 c){ float d = distance(cbcr(c), cbcr(p_key)); float t = p_similarity * 0.3;
  return smoothstep(t, t + 0.004 + p_softness * 0.25, d); }`;

export const chromaKey = defineVideoFilter({
  type: "chroma-key",
  label: "Chroma key",
  group: "composite",
  desc: "Removes a screen colour with soft edges and spill removal; shows a background input, a blur or a colour behind.",
  defaults: { key: "#00b140", similarity: 0.4, softness: 0.25, spill: 0.6, ...KEY_BACK_DEFAULTS },
  params: {
    key: { kind: "color", label: "Key colour" },
    similarity: { min: 0, max: 1, step: 0.01 },
    softness: { min: 0, max: 1, step: 0.01, label: "Edge softness" },
    spill: { min: 0, max: 1, step: 0.01, label: "Spill removal" },
    ...KEY_BACK_PARAMS,
  },
  uniforms: keyBackUniforms,
  textures: keyBackTextures,
  passes: [
    ...blurPasses("p_bgBlur * 0.08", { pre: HEAD + KEY_PRE }),
    {
      glsl: `${HEAD}${COVER}${KEY_BACK}${KEY_ALPHA5}
vec3 despill(vec3 c){
  vec2 k = cbcr(p_key); k /= max(length(k), 1e-4);
  float y = dot(c, vec3(0.299, 0.587, 0.114)); vec2 q = cbcr(c);
  q -= k * max(dot(q, k), 0.0) * p_spill;
  float r = y + q.y / 0.713, b = y + q.x / 0.564;
  return clamp(vec3(r, (y - 0.299 * r - 0.114 * b) / 0.587, b), 0.0, 1.0);
}
vec4 fx(vec2 uv){ return keyed(uv, despill(orig(uv).rgb), keyAlpha5(uv)); }`,
    },
  ],
});
