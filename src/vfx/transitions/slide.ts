// Slide: the incoming clip slides in from the opposite side, pushing the outgoing one out (push) or covering it with a
// soft drop shadow while the covered frame dims (cover). Direction is the direction of motion on screen.
import { defineTransition } from "./shared.ts";

export const slide = defineTransition({
  type: "slide",
  label: "Slide",
  desc: "Slide the next clip in: push the current one out, or cover it.",
  defaults: { direction: "left", mode: "push", shadow: 0.5, ease: "expo" },
  params: {
    direction: { kind: "choice", options: ["left", "right", "up", "down"], label: "Direction (motion)" },
    mode: { kind: "choice", options: ["push", "cover"] },
    shadow: { min: 0, max: 1, step: 0.01 },
  },
  glsl: `
vec4 trans(vec2 uv, float t){
  vec2 d = p_direction < 0.5 ? vec2(-1.0, 0.0) : p_direction < 1.5 ? vec2(1.0, 0.0) : p_direction < 2.5 ? vec2(0.0, 1.0) : vec2(0.0, -1.0);
  vec2 q = uv + d * (1.0 - t);
  float o = dot(q - 0.5, d) - 0.5;
  float px = 1.0 / max(u_res.x, u_res.y);
  vec3 inc = to(mirror(q)).rgb;
  vec3 prev;
  if (p_mode < 0.5) {
    prev = src(mirror(uv - d * t)).rgb;
    prev *= 1.0 - p_shadow * 0.25 * (1.0 - smoothstep(0.0, 0.04, o));
  } else {
    prev = src(uv).rgb * (1.0 - p_shadow * 0.35 * clamp(t, 0.0, 1.0));
    prev *= 1.0 - p_shadow * 0.55 * (1.0 - smoothstep(0.0, 0.07, o)) * smoothstep(0.0, 0.05, clamp(t, 0.0, 1.0));
  }
  return vec4(mix(inc, prev, smoothstep(-px, px, o)), 1.0);
}`,
});
