// Glitch: a digital cut. Around the middle, bands tear sideways, blocks jump, the channels split and the two clips
// interleave band by band before the incoming one takes over; an occasional bright pop. Strength follows the progress
// (none at the ends), the jitter ticks at `rate` per second.
import { defineTransition } from "./shared.ts";

export const glitchCut = defineTransition({
  type: "glitch-cut",
  label: "Glitch",
  desc: "Digital tear: RGB split, jumping blocks, interleaved bands.",
  animated: true,
  flashes: true,
  defaults: { strength: 0.7, split: 0.5, blocks: 0.5, flash: 0.3, rate: 14, ease: "linear" },
  params: {
    strength: { min: 0, max: 1, step: 0.01 },
    split: { min: 0, max: 1, step: 0.01, label: "RGB split" },
    blocks: { min: 0, max: 1, step: 0.01 },
    flash: { min: 0, max: 1, step: 0.01 },
    rate: { min: 2, max: 30, step: 1, unit: "/s" },
  },
  soften: (p, s) => ({ ...p, strength: p.strength * (0.4 + 0.6 * s), flash: p.flash * s * s, rate: Math.min(p.rate, 3 + (p.rate - 3) * s) }),
  glsl: `
vec3 glitchPick(vec2 q, float inc){ return mix(src(clamp(q, 0.0, 1.0)).rgb, to(clamp(q, 0.0, 1.0)).rgb, inc); }
vec4 trans(vec2 uv, float t){
  t = clamp(t, 0.0, 1.0);
  float e = pow(max(sin(PI * t), 0.0), 0.8) * p_strength;
  float tk = floor(u_time * p_rate);
  float rows = mix(10.0, 48.0, hash1(tk + 1.3));
  float row = floor(uv.y * rows);
  float tear = step(1.0 - 0.7 * e, hash(vec2(row, tk + 7.0)));
  float shift = (hash(vec2(row, tk)) - 0.5) * 0.3 * e * p_blocks * tear;
  vec2 grid = vec2(5.0, 9.0) * (1.0 + floor(hash1(tk + 3.1) * 3.0));
  vec2 cell = floor(uv * grid);
  float bk = step(1.0 - 0.4 * e * p_blocks, hash(cell + tk * 1.7));
  vec2 q = uv + vec2(shift, 0.0) + bk * (vec2(hash(cell + tk + 1.0), hash(cell + tk + 2.0)) - 0.5) * 0.12 * e;
  float inc = step(0.5, t + (hash(vec2(row, tk + 11.0)) - 0.5) * 1.2 * e + (bk - 0.5) * 0.3 * e);
  vec2 off = vec2(0.03 * p_split * e * (0.4 + hash1(tk + 5.7)), 0.004 * p_split * e * (hash1(tk + 8.2) - 0.5));
  vec3 c = vec3(glitchPick(q + off, inc).r, glitchPick(q, inc).g, glitchPick(q - off, inc).b);
  c += p_flash * e * step(0.85, hash1(tk + 9.9)) * 0.35;
  c *= 1.0 - 0.15 * e * step(0.5, fract(uv.y * u_res.y * 0.5));
  return vec4(clamp(c, 0.0, 1.0), 1.0);
}`,
});
