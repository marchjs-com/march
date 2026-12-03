// Datamosh: the broken-codec look. The old picture is not replaced: it is dragged along, block by block, by the motion
// of the new frame (motion vectors estimated per block against the previous input), with a little of the new frame's
// change added as a residual, until a "keyframe" (I-frame) refreshes it, all at once on a period or block by block.
import { defineVideoFilter, type FilterContext } from "../filter.ts";

// one decision per drawn frame: did a keyframe tick pass since the last frame (or did time jump: a seek)?
let lastKey = Number.NaN, lastTime = -1, lastFrame = -1, fresh = 1;
const keyframe = (rate: number, ctx: FilterContext): number => {
  if (ctx.frame === lastFrame) return fresh;
  const key = rate > 0 ? Math.floor(ctx.time * rate) : -1;
  fresh = (rate > 0 && key !== lastKey) || ctx.time < lastTime || ctx.time - lastTime > 1 ? 1 : 0;
  lastKey = key; lastTime = ctx.time; lastFrame = ctx.frame;
  return fresh;
};

export const datamosh = defineVideoFilter({
  type: "datamosh",
  label: "Datamosh",
  group: "time",
  desc: "The old picture smears along with the new motion until a keyframe refreshes it: a broken-codec look.",
  feedback: true,
  history: 1,
  flashes: true,
  defaults: { block: 16, smear: 1.5, residual: 0.25, refresh: 0.05, keyframes: 0.25 },
  params: {
    block: { min: 8, max: 48, step: 1, unit: "px", label: "Block size" },
    smear: { min: 0, max: 3, step: 0.01, label: "Smear" },
    residual: { min: 0, max: 1, step: 0.01, label: "New detail" },
    refresh: { min: 0, max: 1, step: 0.01, label: "Block refresh" },
    keyframes: { min: 0, max: 4, step: 0.05, unit: "/s", label: "Keyframes" },
  },
  uniforms: {
    decl: "uniform float u_key;",
    set: (p, ctx) => ({ u_key: keyframe(p.keyframes, ctx) }),
  },
  // under the photosensitivity guard: whole-frame refreshes under 3 per second, gentler smear and block pops
  soften: (p, s) => (s >= 1 ? p : { ...p, keyframes: Math.min(p.keyframes, 2.5), smear: p.smear * s, refresh: p.refresh * s }),
  glsl: `
float L(vec2 p){ return luma(src(p).rgb); }
float H(vec2 p){ return luma(hist(0, p).rgb); }
vec4 fx(vec2 uv){
  vec4 s = src(uv);
  vec4 h0 = hist(0, uv);
  vec4 b0 = back(uv);
  vec2 px = 1.0 / u_res;
  float bs = max(4.0, p_block);
  vec2 cell = floor(uv * u_res / bs);
  vec2 c = (cell + 0.5) * bs * px;
  float g = max(1.5, bs * 0.25);
  // one motion vector per block (px per frame), from brightness constancy at 3x3 points of the block
  float sxx = 1e-3, sxy = 0.0, syy = 1e-3, sxt = 0.0, syt = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 p = c + vec2(float(i), float(j)) * bs * 0.33 * px;
    float ix = (L(p + vec2(g, 0.0) * px) - L(p - vec2(g, 0.0) * px)) / (2.0 * g);
    float iy = (L(p + vec2(0.0, g) * px) - L(p - vec2(0.0, g) * px)) / (2.0 * g);
    float it = L(p) - H(p);
    sxx += ix * ix; sxy += ix * iy; syy += iy * iy; sxt += ix * it; syt += iy * it;
  }
  float det = sxx * syy - sxy * sxy;
  vec2 v = -vec2(syy * sxt - sxy * syt, sxx * syt - sxy * sxt) / max(det, 1e-9);
  float len = length(v);
  v *= min(len, bs * 1.5) / max(len, 1e-4);
  // the old picture carried by the new motion, plus a share of what changed
  vec3 m = back(uv - v * px * p_smear).rgb;
  vec3 r = clamp(m + (s.rgb - h0.rgb) * p_residual, 0.0, 1.0);
  float pop = step(hash(cell + floor(u_time * 24.0) * 0.731), p_refresh * 0.08);
  float refresh = max(max(u_key, pop), max(1.0 - step(0.5, b0.a), 1.0 - step(0.5, h0.a)));
  return vec4(mix(r, s.rgb, refresh), s.a);
}`,
});
