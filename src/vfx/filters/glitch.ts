// Glitch: digital breakup in short bursts: colour channels split apart, blocks of the picture jump sideways, thin
// scanline tears slide across. Between bursts only a faint channel split remains.
import { defineVideoFilter } from "../filter.ts";

export const glitch = defineVideoFilter({
  type: "glitch",
  label: "Glitch",
  group: "retro",
  desc: "Digital breakup in bursts: RGB split, jumping blocks, scanline tears.",
  animated: true,
  flashes: true,
  defaults: { amount: 0.5, rate: 4, split: 0.5, blocks: 0.5, tears: 0.35 },
  params: {
    amount: { min: 0, max: 1, step: 0.01, label: "Bursts" },
    rate: { min: 0.5, max: 12, step: 0.1, unit: "/s", label: "Rate" },
    split: { min: 0, max: 1, step: 0.01, label: "RGB split" },
    blocks: { min: 0, max: 1, step: 0.01, label: "Block shift" },
    tears: { min: 0, max: 1, step: 0.01, label: "Tears" },
  },
  identity: (p) => !p.amount && !p.split,
  // under the photosensitivity guard: bursts under 3 per second, smaller jumps
  soften: (p, s) => (s >= 1 ? p : { ...p, rate: Math.min(p.rate, 2.5), amount: p.amount * s, split: p.split * s, blocks: p.blocks * s, tears: p.tears * s }),
  glsl: `
vec4 fx(vec2 uv){
  float k = floor(u_time * p_rate);
  float on = step(1.0 - p_amount, hash1(k * 1.37 + 0.5));
  float g = on * (0.4 + 0.6 * hash1(k * 7.13 + 2.0));
  // blocks: a coarse random grid, some cells jump sideways
  vec2 grid = vec2(8.0, 18.0) * (0.6 + hash1(k * 3.1 + 1.0));
  vec2 cell = floor(uv * grid);
  float pick = step(0.88 - 0.3 * p_blocks, hash(cell + k * 0.917));
  uv.x += pick * (hash(cell.yx + k * 1.71) - 0.5) * 0.3 * p_blocks * g;
  // tears: thin rows sliding
  float row = floor(uv.y * 120.0);
  float tear = step(0.97 - 0.12 * p_tears, hash(vec2(row, k + 3.0)));
  uv.x += tear * (hash(vec2(k, row)) - 0.5) * 0.15 * p_tears * g;
  uv.x = fract(uv.x);
  // channel split: faint all the time, wide in a burst
  float sp = p_split * (0.0015 + 0.025 * g);
  vec2 dir = vec2(1.0, (hash1(k * 5.3) - 0.5) * 0.5 * g);
  vec4 s = src(uv);
  vec3 c = vec3(src(uv + dir * sp).r, s.g, src(uv - dir * sp).b);
  // a burst sometimes crushes a block's colours
  float crush = pick * g * step(0.6, hash(cell + k * 2.3));
  c = mix(c, floor(c * 4.0) / 4.0, crush);
  return vec4(c, s.a);
}`,
});
