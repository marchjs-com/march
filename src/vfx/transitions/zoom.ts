// Zoom: punch through the frame. The outgoing clip rushes in toward the centre, the incoming one arrives enlarged and
// settles, both smeared radially by the speed of the move (strongest at the cut).
import { defineTransition } from "./shared.ts";

export const zoom = defineTransition({
  type: "zoom",
  label: "Zoom",
  desc: "Zoom through the frame with a radial speed smear.",
  defaults: { amount: 1.2, smear: 0.6, center: [0.5, 0.5] as [number, number] },
  params: {
    amount: { min: 0.2, max: 3, step: 0.01, label: "Zoom" },
    smear: { min: 0, max: 1, step: 0.01 },
    center: { kind: "point" },
  },
  glsl: `
vec4 trans(vec2 uv, float t){
  t = clamp(t, 0.0, 1.0);
  vec2 c = p_center;
  float sa = 1.0 + p_amount * 4.0 * t * t;
  float sb = 1.0 + p_amount * 4.0 * (1.0 - t) * (1.0 - t);
  float w = smoothstep(0.4, 0.6, t);
  float k = p_smear * 0.3 * sin(PI * t);
  float j = hash(uv * u_res);
  vec3 a = vec3(0.0), b = vec3(0.0);
  for (int i = 0; i < 14; i++) {
    float f = 1.0 - k * (float(i) + j) / 14.0;
    vec2 d = (uv - c) * f;
    if (w < 1.0) a += src(clamp(c + d / sa, 0.0, 1.0)).rgb;
    if (w > 0.0) b += to(clamp(c + d / sb, 0.0, 1.0)).rgb;
  }
  return vec4(mix(a, b, w) / 14.0, 1.0);
}`,
});
