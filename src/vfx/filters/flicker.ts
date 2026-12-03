// Flicker: the uneven light of an old projector: exposure wavers from frame to frame, a little unevenly across the
// picture, and the frame weaves slightly in the gate.
import { defineVideoFilter } from "../filter.ts";

export const flicker = defineVideoFilter({
  type: "flicker",
  label: "Flicker",
  group: "retro",
  desc: "Old projector light: wavering exposure and a slight gate weave.",
  animated: true,
  flashes: true,
  defaults: { amount: 0.3, speed: 12, weave: 0.2 },
  params: {
    amount: { min: 0, max: 1, step: 0.01, label: "Amount" },
    speed: { min: 1, max: 24, step: 0.5, unit: "/s", label: "Speed" },
    weave: { min: 0, max: 1, step: 0.01, label: "Gate weave" },
  },
  identity: (p) => !p.amount && !p.weave,
  // under the photosensitivity guard: under 3 changes a second, shallower
  soften: (p, s) => (s >= 1 ? p : { ...p, speed: Math.min(p.speed, 2.5), amount: p.amount * s, weave: p.weave * s }),
  glsl: `
vec4 fx(vec2 uv){
  float t = u_time * p_speed;
  float k = floor(t);
  float f = mix(hash1(k), hash1(k + 1.0), smoothstep(0.0, 1.0, fract(t)));
  // gate weave: a slow, small wander of the frame
  vec2 w = vec2(vnoise(vec2(t * 0.35, 1.7)) - 0.5, vnoise(vec2(3.1, t * 0.3)) - 0.5) * 0.006 * p_weave;
  vec4 s = src(uv + w);
  // exposure: the whole frame, plus a soft uneven patch
  float patchy = vnoise(uv * 2.0 + k * 0.37) - 0.5;
  float e = 1.0 + ((f - 0.5) * 0.5 + patchy * 0.12) * p_amount;
  vec3 c = s.rgb * e;
  return vec4(clamp(c, 0.0, 1.0), s.a);
}`,
});
