// Rack focus (a hook: needs a depth map input, see depth-kit): a lens's shallow focus from a depth map — everything
// blurs by how far it is from the focus distance (|depth − focus| beyond an in-focus range, × aperture), with a
// variable-radius blur over four half-size passes; in-focus parts stay full-resolution sharp. Pull focus by
// keyframing `focus`. Without a depth input (or an all-black one) the picture passes through.
import { defineVideoFilter, type FilterPass } from "../filter.ts";
import { DEPTH, depthTextures, depthUniforms } from "../depth-kit.ts";

const COC = `${DEPTH}
float coc(vec2 uv){ return clamp((abs(depthAt(uv) - p_focus) - p_range) / 0.35, 0.0, 1.0); }`;

// one direction of the variable blur: a neighbour adds to a pixel when both its own blur and the pixel's reach that far
// (so sharp parts take no colour from the blur around them, and blur doesn't smear over them)
const blur = (dir: string): FilterPass => ({
  scale: 0.5,
  glsl: `${COC}
vec4 fx(vec2 uv){
  if (!hasDepth()) return src(uv);
  float c0 = coc(uv);
  vec2 d = ${dir} * p_aperture * 0.03 / 6.0;
  vec3 acc = src(uv).rgb; float ws = 1.0;
  for (int i = 1; i <= 6; i++){
    float r = float(i) / 6.0, g = exp(-r * r * 2.0);
    vec2 qa = uv + d * float(i), qb = uv - d * float(i);
    float wa = g * smoothstep(r - 0.25, r, min(c0, coc(qa) + 0.2)), wb = g * smoothstep(r - 0.25, r, min(c0, coc(qb) + 0.2));
    acc += src(qa).rgb * wa + src(qb).rgb * wb; ws += wa + wb;
  }
  return vec4(acc / ws, 1.0);
}`,
});
const H = "vec2(u_res.y / u_res.x, 0.0)", V = "vec2(0.0, 1.0)";

export const rackFocus = defineVideoFilter({
  type: "rack-focus",
  label: "Rack focus",
  group: "depth",
  desc: "Shallow focus from a depth map input: blur grows with distance from the focus plane. Keyframe focus to pull it.",
  defaults: { focus: 0.7, aperture: 0.5, range: 0.05, depth: "depth" },
  params: {
    focus: { min: 0, max: 1, step: 0.01, label: "Focus distance" },
    aperture: { min: 0, max: 1, step: 0.01 },
    range: { min: 0, max: 0.5, step: 0.01, label: "In-focus range" },
    depth: { kind: "text", label: "Depth input" },
  },
  identity: (p) => !p.aperture,
  uniforms: depthUniforms,
  textures: depthTextures,
  passes: [
    blur(H), blur(V), blur(H), blur(V),
    {
      glsl: `${COC}
vec4 fx(vec2 uv){
  if (!hasDepth()) return orig(uv);
  return vec4(mix(orig(uv).rgb, src(uv).rgb, smoothstep(0.0, 0.3, coc(uv))), 1.0);
}`,
    },
  ],
});
