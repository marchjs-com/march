// Letterbox: anamorphic bars that frame the picture at a cinema aspect (2.39, 2.0, 1.85 or any), sliding in and out
// with `progress` (keyframe it for an opening or a closing). A frame wider than the aspect gets side bars instead.
import { defineVideoFilter } from "../filter.ts";

const ASPECTS = ["2.39", "2.0", "1.85", "custom"] as const;

export const letterbox = defineVideoFilter({
  type: "letterbox",
  label: "Letterbox",
  group: "cinematic",
  desc: "Cinema bars at 2.39, 2.0, 1.85 or a custom aspect; slide them in and out with progress.",
  defaults: { aspect: "2.39" as (typeof ASPECTS)[number], custom: 2.2, color: "#000000", opacity: 1, progress: 1, softness: 0 },
  params: {
    aspect: { kind: "choice", options: ASPECTS, labels: ["2.39 : 1 (scope)", "2 : 1", "1.85 : 1 (flat)", "Custom"], label: "Aspect" },
    custom: { min: 1, max: 3.5, step: 0.01, label: "Custom aspect" },
    color: { kind: "color", label: "Bar colour" },
    opacity: { min: 0, max: 1, step: 0.01, label: "Bar opacity" },
    progress: { min: 0, max: 1, step: 0.01, label: "In / out" },
    softness: { min: 0, max: 1, step: 0.01, label: "Edge softness" },
  },
  identity: (p) => p.progress <= 0 || p.opacity <= 0,
  glsl: `
vec4 fx(vec2 uv){
  vec4 c = src(uv);
  float target = p_aspect < 0.5 ? 2.39 : p_aspect < 1.5 ? 2.0 : p_aspect < 2.5 ? 1.85 : max(p_custom, 0.1);
  float a = u_res.x / u_res.y;
  // eased in and out: the bars glide rather than snap
  float e = clamp(p_progress, 0.0, 1.0); e = e * e * e * (e * (e * 6.0 - 15.0) + 10.0);
  bool rows = target >= a;
  float bar = 0.5 * (rows ? 1.0 - a / target : 1.0 - target / a) * e;
  float px = rows ? 1.0 / u_res.y : 1.0 / u_res.x;
  float d = (rows ? min(uv.y, 1.0 - uv.y) : min(uv.x, 1.0 - uv.x)) - bar;
  float soft = p_softness * 0.04;
  float inside = smoothstep(-0.5 * px, 0.5 * px + soft, d + soft * 0.5);
  return vec4(mix(c.rgb, p_color, (1.0 - inside) * p_opacity), c.a);
}`,
});
