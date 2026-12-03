// Warp: the classic music-visualizer motion. Every frame the previous output is zoomed, turned, rippled and
// hue-shifted a little, faded, and the new picture is laid over it: whatever is drawn (a waveform, bars, a generator)
// leaves tunnels, spirals and smoke behind. Audio: bass kicks the zoom, mid turns, treble ripples, level lengthens
// the trails.
import { defineVideoFilter } from "../filter.ts";
import { REACT_DEFAULTS, reactParams } from "../generative-kit.ts";

export const warp = defineVideoFilter({
  type: "warp",
  label: "Warp feedback",
  group: "visualizer",
  desc: "Feedback zoom, rotation and ripple with fading, hue-shifting trails: the music-visualizer motion.",
  feedback: true,
  animated: true,
  defaults: {
    zoom: 1.015, rotation: 0.5, warp: 0.3, decay: 0.85, hue: 0.1, center: [0.5, 0.5] as [number, number], combine: "max", ...REACT_DEFAULTS,
  },
  params: {
    zoom: { min: 0.9, max: 1.1, step: 0.001, centered: true, label: "Zoom" },
    rotation: { min: -5, max: 5, step: 0.05, centered: true, unit: "°", label: "Rotation" },
    warp: { min: 0, max: 1, step: 0.01, label: "Warp" },
    decay: { min: 0, max: 0.99, step: 0.01, label: "Trail" },
    hue: { min: 0, max: 1, step: 0.01, label: "Hue drift" },
    center: { kind: "point", label: "Centre" },
    combine: { kind: "choice", options: ["max", "screen", "add"], labels: ["Brightest", "Screen", "Add"], label: "Combine" },
    ...reactParams,
  },
  identity: (p) => !p.decay,
  glsl: `
vec4 fx(vec2 uv){
  vec4 s = src(uv);
  vec2 asp = aspect();
  vec2 d = (uv - p_center) * asp;
  float zoom = max(0.5, p_zoom + p_bass * 0.035);
  d = rot(d, radians(p_rotation * (1.0 + p_mid * 1.5) + p_mid * 1.2)) / zoom;
  float w = p_warp * (1.0 + p_treble * 1.5);
  d += w * 0.01 * vec2(sin(d.y * 7.0 + u_time * 1.3), cos(d.x * 6.0 - u_time * 1.1));
  d += w * 0.006 * (vec2(vnoise(d * 3.0 + u_time * 0.2), vnoise(d * 3.0 + 7.1 - u_time * 0.2)) - 0.5);
  vec2 q = p_center + d / asp;
  vec4 b = back(q);
  if (b.a < 0.5) return s;
  vec3 tr = b.rgb;
  if (p_hue > 0.0) { vec3 h = rgb2hsv(tr); h.x = fract(h.x + p_hue * 0.02); tr = hsv2rgb(h); }
  float decay = min(0.995, p_decay + p_level * (1.0 - p_decay) * 0.5);
  // fade (the small subtraction lets 8-bit trails reach black) and vanish past the frame's edge
  vec2 e = smoothstep(vec2(0.0), vec2(0.02), q) * smoothstep(vec2(0.0), vec2(0.02), 1.0 - q);
  tr = max(tr * decay - 1.5 / 255.0, 0.0) * e.x * e.y;
  vec3 c = p_combine < 0.5 ? max(s.rgb, tr) : p_combine < 1.5 ? screen(s.rgb, tr) : min(s.rgb + tr, 1.0);
  return vec4(c, s.a);
}`,
});
