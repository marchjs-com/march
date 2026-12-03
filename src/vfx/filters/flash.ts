// Flash: a burst of light (white or any colour) every `period` seconds that dies away over `decay`: beat flashes,
// camera flashes, lightning cuts.
import { defineVideoFilter } from "../filter.ts";

export const flash = defineVideoFilter({
  type: "flash",
  label: "Flash",
  group: "composite",
  desc: "A pulse of light on a period that fades away: beat and camera flashes.",
  animated: true,
  flashes: true,
  defaults: { amount: 0.7, period: 1, decay: 0.25, offset: 0, color: "#ffffff" },
  params: {
    amount: { min: 0, max: 1, step: 0.01, label: "Amount" },
    period: { min: 0.1, max: 4, step: 0.05, unit: "s", label: "Every" },
    decay: { min: 0.02, max: 1, step: 0.01, unit: "s", label: "Fade" },
    offset: { min: 0, max: 1, step: 0.01, label: "Phase" },
    color: { kind: "color", label: "Colour" },
  },
  identity: (p) => !p.amount,
  // under the photosensitivity guard: under 3 pulses a second, dimmer and slower to fade
  soften: (p, s) => (s >= 1 ? p : { ...p, period: Math.max(p.period, 0.4), amount: p.amount * s, decay: Math.max(p.decay, 0.25) }),
  glsl: `
vec4 fx(vec2 uv){
  vec4 s = src(uv);
  float ph = mod(u_time / max(p_period, 0.01) + 1.0 - p_offset, 1.0) * p_period;
  float e = exp(-ph / max(p_decay * 0.35, 0.005)) * p_amount;
  vec3 c = mix(s.rgb, screen(s.rgb, p_color), e);
  return vec4(c, s.a);
}`,
});
