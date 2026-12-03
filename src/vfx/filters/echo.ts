// Echo: the previous output fed back under the new frame, fading, and drifting a little each frame (zoom, turn,
// shift): video feedback tunnels, dreamy repeats of a move.
import { defineVideoFilter } from "../filter.ts";

export const echo = defineVideoFilter({
  type: "echo",
  label: "Echo",
  group: "time",
  desc: "Fading repeats of the picture that drift, zoom and turn: video feedback.",
  feedback: true,
  defaults: { decay: 0.82, zoom: 0.012, rotate: 0, shiftX: 0, shiftY: 0, mode: "lighten" },
  params: {
    decay: { min: 0, max: 0.98, step: 0.01, label: "Decay" },
    zoom: { min: -0.05, max: 0.05, step: 0.001, centered: true, label: "Zoom drift" },
    rotate: { min: -5, max: 5, step: 0.1, centered: true, unit: "°", label: "Turn drift" },
    shiftX: { min: -1, max: 1, step: 0.01, centered: true, label: "Drift x" },
    shiftY: { min: -1, max: 1, step: 0.01, centered: true, label: "Drift y" },
    mode: { kind: "choice", options: ["lighten", "screen", "blend"], labels: ["Lighten", "Screen", "Blend"], label: "Mode" },
  },
  identity: (p) => !p.decay,
  glsl: `
vec4 fx(vec2 uv){
  vec4 s = src(uv);
  vec2 a = aspect();
  vec2 p = rot((uv - 0.5) * a, p_rotate * PI / 180.0) / a / (1.0 + p_zoom) + 0.5;
  vec2 q = p + vec2(-p_shiftX, p_shiftY) * 0.01;
  vec4 b = back(q);
  if (b.a < 0.5) b = s;
  float inside = step(0.0, q.x) * step(q.x, 1.0) * step(0.0, q.y) * step(q.y, 1.0);
  vec3 e = b.rgb * p_decay * inside;
  vec3 c = p_mode < 0.5 ? max(s.rgb, e) : p_mode < 1.5 ? screen(s.rgb, e) : mix(s.rgb, mix(s.rgb, b.rgb, inside), p_decay);
  return vec4(c, s.a);
}`,
});
