// VHS: tape look — chroma bleed, tracking wobble, head-switching noise at the bottom, soft scanlines and grain.
import { defineVideoFilter } from "../filter.ts";

export const vhs = defineVideoFilter({
  type: "vhs",
  label: "VHS",
  group: "retro",
  desc: "Tape look: colour bleed, tracking wobble, noise band, scanlines.",
  animated: true,
  defaults: { bleed: 0.5, tracking: 0.3, noise: 0.35, scanlines: 0.4 },
  params: {
    bleed: { min: 0, max: 1, step: 0.01 },
    tracking: { min: 0, max: 1, step: 0.01 },
    noise: { min: 0, max: 1, step: 0.01 },
    scanlines: { min: 0, max: 1, step: 0.01 },
  },
  identity: (p) => !p.bleed && !p.tracking && !p.noise && !p.scanlines,
  glsl: `
vec4 fx(vec2 uv){
  float t = u_time;
  float wob = (vnoise(vec2(uv.y * 40.0, t * 6.0)) - 0.5) * 0.006 * p_tracking;
  float band = smoothstep(0.06, 0.0, uv.y) * p_tracking;
  uv.x += wob + band * (hash(vec2(floor(uv.y * 240.0), floor(t * 30.0))) - 0.5) * 0.06;
  float b = 0.004 * p_bleed;
  vec3 c = vec3(src(uv + vec2(b, 0.0)).r, src(uv).g, src(uv - vec2(b, 0.0)).b);
  float y = luma(c); c = mix(vec3(y), c, 1.0 + 0.2 * p_bleed);
  c *= 1.0 - p_scanlines * 0.18 * (0.5 + 0.5 * sin(uv.y * u_res.y * PI));
  c += (hash(uv * u_res + t * 91.0) - 0.5) * 0.18 * p_noise;
  c += band * hash(uv * vec2(400.0, 50.0) + t) * 0.5 * p_noise;
  return vec4(clamp(c, 0.0, 1.0), 1.0);
}`,
});
