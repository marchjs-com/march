// Strobe: stop-motion stutter. A frame is caught `rate` times a second and held (through the filter's own feedback)
// until the next one: the choppy look of a strobe-lit dance floor or a low shutter rate.
import { defineVideoFilter, type FilterContext } from "../filter.ts";

// one decision per drawn frame: has a new catch tick passed since the last frame (or did time jump: a seek)?
let lastKey = Number.NaN, lastTime = -1, lastFrame = -1, fresh = 1;
const caught = (rate: number, ctx: FilterContext): number => {
  if (ctx.frame === lastFrame) return fresh;
  const key = Math.floor(ctx.time * Math.max(0.1, rate));
  fresh = key !== lastKey || ctx.time < lastTime || ctx.time - lastTime > 1 ? 1 : 0;
  lastKey = key; lastTime = ctx.time; lastFrame = ctx.frame;
  return fresh;
};

export const strobe = defineVideoFilter({
  type: "strobe",
  label: "Strobe",
  group: "time",
  desc: "Holds a frame and jumps to the next a few times a second: stop-motion stutter.",
  feedback: true,
  flashes: true,
  defaults: { rate: 8, dim: 0 },
  params: {
    rate: { min: 1, max: 30, step: 0.5, unit: "/s", label: "Frames per second" },
    dim: { min: 0, max: 1, step: 0.01, label: "Fade between" },
  },
  uniforms: {
    decl: "uniform float u_new;",
    set: (p, ctx) => ({ u_new: caught(p.rate, ctx) }),
  },
  // under the photosensitivity guard: fewer than 3 changes a second, no fading pulse
  soften: (p, s) => (s >= 1 ? p : { ...p, rate: Math.min(p.rate, 2.5), dim: p.dim * s }),
  glsl: `
vec4 fx(vec2 uv){
  vec4 s = src(uv);
  vec4 b = back(uv);
  float take = max(u_new, 1.0 - step(0.5, b.a));
  // dim: a held frame slowly darkens towards the next catch (a strobe light's decay); a new catch starts bright
  vec3 c = mix(b.rgb * (1.0 - p_dim * 0.08), s.rgb, take);
  return vec4(c, s.a);
}`,
});
