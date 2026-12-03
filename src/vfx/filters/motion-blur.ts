// Motion blur: each pixel is smeared along its own motion (a local optical-flow estimate against the previous frame),
// then mixed with the last frames in linear light: a film shutter for footage shot too crisp.
import { defineVideoFilter } from "../filter.ts";

export const motionBlur = defineVideoFilter({
  type: "motion-blur",
  label: "Motion blur",
  group: "time",
  desc: "Smears moving things along their motion, like an open film shutter.",
  history: 4,
  defaults: { shutter: 0.5, ghost: 0.25 },
  params: {
    shutter: { min: 0, max: 1, step: 0.01, label: "Shutter" },
    ghost: { min: 0, max: 1, step: 0.01, label: "Frame trail" },
  },
  identity: (p) => !p.shutter && !p.ghost,
  glsl: `
float L(vec2 p){ return luma(src(p).rgb); }
vec4 fx(vec2 uv){
  vec2 px = 1.0 / u_res;
  vec4 s = src(uv);
  // local motion (px per frame) from brightness constancy over a 3x3 window
  float sxx = 1e-3, sxy = 0.0, syy = 1e-3, sxt = 0.0, syt = 0.0;
  float have = step(0.5, hist(0, uv).a);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 p = uv + vec2(float(i), float(j)) * 4.0 * px;
    float ix = (L(p + vec2(3.0, 0.0) * px) - L(p - vec2(3.0, 0.0) * px)) / 6.0;
    float iy = (L(p + vec2(0.0, 3.0) * px) - L(p - vec2(0.0, 3.0) * px)) / 6.0;
    float it = (L(p) - luma(hist(0, p).rgb)) * have;
    sxx += ix * ix; sxy += ix * iy; syy += iy * iy; sxt += ix * it; syt += iy * it;
  }
  float det = sxx * syy - sxy * sxy;
  vec2 v = -vec2(syy * sxt - sxy * syt, sxx * syt - sxy * sxt) / max(det, 1e-9);
  float len = length(v);
  v *= min(len, 40.0) / max(len, 1e-4);
  // the shutter: 9 taps across the motion of one frame (shutter 1 = a full frame interval)
  vec3 acc = vec3(0.0);
  for (int k = 0; k < 9; k++) {
    float t = (float(k) / 8.0 - 0.5) * p_shutter * 2.0;
    acc += pow(src(uv + v * px * t).rgb, vec3(2.2));
  }
  acc /= 9.0;
  // trail of the previous frames, fading
  float wsum = 1.0;
  float w = p_ghost * 0.7;
  for (int i = 0; i < 4; i++) {
    vec4 h = hist(i, uv);
    float wi = w * step(0.5, h.a);
    acc += pow(h.rgb, vec3(2.2)) * wi; wsum += wi;
    w *= 0.6;
  }
  return vec4(pow(acc / wsum, vec3(1.0 / 2.2)), s.a);
}`,
});
