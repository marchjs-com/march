// Spin: the outgoing frame spins away and shrinks to nothing over a soft shadow, uncovering the incoming frame, which
// counter-rotates the last few degrees into place while settling from a slight enlargement.
import { defineTransition } from "./shared.ts";

export const spin = defineTransition({
  type: "spin",
  label: "Spin",
  desc: "Spin the current clip away, uncovering the next one settling into place.",
  defaults: { turns: 0.5, direction: "clockwise", zoom: 0.3, shadow: 0.6 },
  params: {
    turns: { min: 0.125, max: 2, step: 0.025 },
    direction: { kind: "choice", options: ["clockwise", "counterclockwise"] },
    zoom: { min: 0, max: 1, step: 0.01 },
    shadow: { min: 0, max: 1, step: 0.01 },
  },
  glsl: `
vec4 trans(vec2 uv, float t){
  vec2 ar = aspect();
  vec2 p = (uv - 0.5) * ar;
  float sg = p_direction < 0.5 ? 1.0 : -1.0;
  float tc = clamp(t, 0.0, 1.0);
  float s = max(1.0 - tc, 1e-4);
  float A = sg * p_turns * TAU * t;
  vec2 pa = rot(p, A);
  vec2 qa = pa / s / ar + 0.5;
  float sd = sdBox(pa, ar * 0.5 * s);
  float B = -sg * 0.6 * (1.0 - t) * (1.0 - t);
  float sb = 1.0 + p_zoom * (1.0 - tc) * (1.0 - tc);
  vec3 b = to(mirror(rot(p, B) / sb / ar + 0.5)).rgb;
  b *= 1.0 - p_shadow * 0.6 * exp(-max(sd, 0.0) / (0.02 + 0.08 * s)) * s;
  b *= 1.0 - 0.25 * p_shadow * (1.0 - tc);
  float px = 1.5 / u_res.y;
  vec3 a = src(clamp(qa, 0.0, 1.0)).rgb;
  return vec4(mix(a, b, smoothstep(-px, px, sd)), 1.0);
}`,
});
