// 3D photo (a hook: needs a depth map input, see depth-kit): a still or a clip given gentle camera motion from its
// depth map — near parts move more than far ones along an orbit, a sideways swing, a dolly in and out or a vertigo
// zoom. Each output pixel searches the depth layers from near to far for the surface that lands on it (parallax
// occlusion), so near things cover far ones; the gaps they open are filled by stretching what is behind. Without a
// depth input (or an all-black one) the picture passes through.
import { defineVideoFilter } from "../filter.ts";
import { DEPTH, depthTextures, depthUniforms } from "../depth-kit.ts";

const MOTIONS = ["orbit", "swing", "dolly", "vertigo"] as const;

export const photo3d = defineVideoFilter({
  type: "photo-3d",
  label: "3D photo",
  group: "depth",
  desc: "Parallax camera motion from a depth map input: orbit, swing, dolly or vertigo zoom.",
  animated: true,
  defaults: { motion: "orbit" as (typeof MOTIONS)[number], amount: 0.5, speed: 1, focus: 0.5, depth: "depth" },
  params: {
    motion: { kind: "choice", options: MOTIONS, labels: ["Orbit", "Swing", "Dolly", "Vertigo"] },
    amount: { min: 0, max: 1, step: 0.01, label: "Depth" },
    speed: { min: 0.1, max: 3, step: 0.05 },
    focus: { min: 0, max: 1, step: 0.01, label: "Still plane" },
    depth: { kind: "text", label: "Depth input" },
  },
  identity: (p) => !p.amount,
  // reduced motion: slower, smaller moves
  soften: (p, s) => ({ ...p, amount: p.amount * (0.4 + 0.6 * s), speed: p.speed * (0.4 + 0.6 * s) }),
  uniforms: depthUniforms,
  textures: depthTextures,
  glsl: `${DEPTH}
vec4 fx(vec2 uv){
  if (!hasDepth()) return src(uv);
  float ph = u_time * p_speed * TAU / 6.0, A = p_amount;
  vec2 sh = vec2(0.0); float zk = 0.0;
  if (p_motion < 0.5) sh = vec2(cos(ph), sin(ph) * 0.6);
  else if (p_motion < 1.5) sh = vec2(sin(ph), 0.0);
  else if (p_motion < 2.5) { zk = 0.5 - 0.5 * cos(ph); sh = vec2(0.0, 0.15 * sin(ph)); }
  else zk = -(0.5 - 0.5 * cos(ph));
  sh *= A * 0.045 * vec2(u_res.y / u_res.x, 1.0);
  zk *= A * 0.35;
  float over = 1.0 + A * 0.06;   // a little overscan keeps the frame edges filled
  // where a surface at depth h that lands on uv comes from
  vec2 s = uv, prevS = uv; float prevD = 0.0;
  for (int i = 0; i <= 24; i++){
    float h = 1.0 - float(i) / 24.0;
    vec2 q = 0.5 + ((uv - 0.5) / over - sh * (h - p_focus)) / (1.0 + zk * (h - p_focus));
    float d = depthAt(q) - h;
    if (d >= 0.0){
      // refine between this layer and the previous one
      float t = i == 0 ? 1.0 : prevD / (prevD - d);
      s = i == 0 ? q : mix(prevS, q, clamp(t, 0.0, 1.0));
      break;
    }
    prevD = d; prevS = q; s = q;
  }
  return vec4(src(clamp(s, 0.5 / u_res, 1.0 - 0.5 / u_res)).rgb, 1.0);
}`,
});
