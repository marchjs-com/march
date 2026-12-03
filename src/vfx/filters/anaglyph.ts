// Anaglyph: red / cyan stereo 3D. With a depth map (the `depth` param: a renderer input name, a frame source, or a
// hook `(ctx) => source`; else the renderer input "depth"; white = near) each eye's view is shifted by its parallax
// around the convergence depth; without one, the whole picture is offset by a fixed amount (it floats at one depth).
// Colour modes: optimized (less retinal rivalry: the red eye sees the green / blue of its view), half-colour, gray.
import { defineVideoFilter, type FilterContext, type TexSource } from "../filter.ts";

/** A depth source given to the filter. @tr Süzgece verilen derinlik kaynağı. */
export type DepthHook = string | TexSource | ((ctx: FilterContext) => TexSource) | undefined;
/** The depth map for this frame (null: none). */
export function depthSource(d: DepthHook, ctx: FilterContext): TexSource {
  if (typeof d === "function") return d(ctx) ?? null;
  if (typeof d === "string") return ctx.input(d || "depth");
  return d ?? ctx.input("depth");
}

export const anaglyph = defineVideoFilter({
  type: "anaglyph",
  label: "Anaglyph 3D",
  group: "look",
  desc: "Red / cyan stereo from a depth map (or a fixed offset); optimized, half-colour or gray.",
  defaults: { strength: 0.5, convergence: 0.5, mode: "optimized", swap: false, depth: "" as DepthHook },
  params: {
    strength: { min: 0, max: 1, step: 0.01, label: "Depth strength" },
    convergence: { min: 0, max: 1, step: 0.01, label: "Screen depth" },
    mode: { kind: "choice", options: ["optimized", "half-color", "gray"], labels: ["Optimized", "Half colour", "Gray"], label: "Colour" },
    swap: { kind: "bool", label: "Cyan on the left" },
    depth: { kind: "media", label: "Depth map" },
  },
  textures: { depth: (p, ctx) => depthSource(p.depth, ctx) },
  uniforms: {
    decl: "uniform float u_hasDepth;",
    set: (p, ctx) => ({ u_hasDepth: depthSource(p.depth, ctx) ? 1 : 0 }),
  },
  glsl: `
float agDepth(vec2 uv){ return u_hasDepth > 0.5 ? texture(t_depth, uv).r : 0.75; }
// parallax of an eye at uv: refined once (the depth under the shifted point)
float agShift(vec2 uv, float dir){
  float s = p_strength * 0.012;
  float par = (agDepth(uv) - p_convergence) * s;
  return (agDepth(uv + vec2(dir * par, 0.0)) - p_convergence) * s;
}
vec4 fx(vec2 uv){
  // the red channel shows the left eye's view (the right eye's with swap)
  float dl = p_swap > 0.5 ? -1.0 : 1.0;
  vec3 L = src(uv + vec2(dl * agShift(uv, dl), 0.0)).rgb;
  vec3 R = src(uv - vec2(dl * agShift(uv, -dl), 0.0)).rgb;
  vec3 c;
  if (p_mode < 0.5) c = vec3(pow(clamp(0.7 * L.g + 0.3 * L.b, 0.0, 1.0), 1.0 / 1.5) , R.g, R.b);
  else if (p_mode < 1.5) c = vec3(luma(L), R.g, R.b);
  else c = vec3(luma(L), vec2(luma(R)));
  return vec4(c, src(uv).a);
}`,
});
