// Cinema 24: the motion of film. The picture only changes 24 times a second (held through the filter's own feedback
// between catches) and each caught frame is exposed over the shutter angle: the previous frames blended in by how long
// a 180° (or any) shutter stays open at this display rate, in linear light, so motion smears like a film camera's.
import { defineVideoFilter, type FilterContext } from "../filter.ts";

// one decision per drawn frame (two instances in one frame agree): has a new catch tick passed, or did time jump?
let lastKey = Number.NaN, lastTime = -1, lastFrame = -1, fresh = 1, fps = 60;
const caught = (rate: number, ctx: FilterContext): number => {
  if (ctx.frame === lastFrame) return fresh;
  const dt = ctx.time - lastTime;
  if (dt > 0.002 && dt < 0.25) fps = fps * 0.9 + (1 / dt) * 0.1;
  const key = Math.floor(ctx.time * Math.max(1, rate));
  fresh = key !== lastKey || dt < 0 || dt > 1 ? 1 : 0;
  lastKey = key; lastTime = ctx.time; lastFrame = ctx.frame;
  return fresh;
};
/** Weights of the four previous frames: the shutter stays open `shutter / 360` of a film frame, i.e. that many display frames. */
export const shutterWeights = (shutter: number, rate: number, displayFps: number): number[] => {
  const open = Math.min(5, Math.max(1, (shutter / 360) * (displayFps / Math.max(1, rate))));
  return [1, 2, 3, 4].map((i) => Math.min(1, Math.max(0, open - i)));
};

export const cinema24 = defineVideoFilter({
  type: "cinema-24",
  label: "Cinema 24",
  group: "cinematic",
  desc: "Film motion: the picture updates 24 times a second with shutter-angle motion blur.",
  feedback: true,
  history: 4,
  defaults: { fps: 24, shutter: 180 },
  params: {
    fps: { min: 12, max: 30, step: 1, unit: "fps", label: "Frame rate" },
    shutter: { min: 0, max: 360, step: 5, unit: "°", label: "Shutter angle" },
  },
  uniforms: {
    decl: "uniform float u_new; uniform vec4 x_w;",
    set: (p, ctx) => {
      const u = caught(p.fps, ctx);
      return { u_new: u, x_w: shutterWeights(p.shutter, p.fps, fps) };
    },
  },
  glsl: `
vec4 fx(vec2 uv){
  vec4 s = src(uv);
  // the exposure: this frame and the ones the shutter saw before it, blended in linear light
  vec3 acc = s.rgb * s.rgb; float tw = 1.0;
  for (int i = 0; i < 4; i++){
    vec4 h = hist(i, uv);
    float w = x_w[i] * step(0.5, h.a);
    acc += h.rgb * h.rgb * w; tw += w;
  }
  vec3 shot = sqrt(acc / tw);
  // held between catches; an empty buffer (alpha 0) takes the live frame
  vec4 b = back(uv);
  float take = max(u_new, 1.0 - step(0.5, b.a));
  return vec4(mix(b.rgb, shot, take), s.a);
}`,
});
