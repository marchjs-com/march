// Frame blend: the current frame averaged (in linear light) with up to four previous ones: smooths stepping slow
// motion and low frame rates into soft cross-fades.
import { defineVideoFilter } from "../filter.ts";

export const frameBlend = defineVideoFilter({
  type: "frame-blend",
  label: "Frame blend",
  group: "time",
  desc: "Blends the last frames together: smooth slow motion and low frame rates.",
  history: 4,
  defaults: { amount: 0.5 },
  params: { amount: { min: 0, max: 1, step: 0.01, label: "Frames" } },
  identity: (p) => !p.amount,
  glsl: `
vec4 fx(vec2 uv){
  vec4 s = src(uv);
  vec3 acc = pow(s.rgb, vec3(2.2));
  float wsum = 1.0;
  float n = p_amount * 4.0;
  for (int i = 0; i < 4; i++) {
    vec4 h = hist(i, uv);
    float w = clamp(n - float(i), 0.0, 1.0) * step(0.5, h.a);
    acc += pow(h.rgb, vec3(2.2)) * w; wsum += w;
  }
  return vec4(pow(acc / wsum, vec3(1.0 / 2.2)), s.a);
}`,
});
