// Shared pieces of the depth filters (rack focus, 3D photo). They are hooks: the depth map comes from the app's own
// model as a named renderer input (`depth` param, default "depth"; white = near, black = far); March ships no model.
// Without one the filters pass the picture through. `identity()` cannot see textures, so the GLSL checks too: no input
// (x_hasdepth 0) or an all-black map (a few samples) → the input unchanged.
import type { FilterContext, TexSource } from "./filter.ts";

export interface DepthParams { depth: string }
const inputOf = (p: DepthParams, ctx: FilterContext): TexSource => ctx.input(p.depth || "depth");
export const depthUniforms = { decl: "uniform float x_hasdepth;", set: (p: DepthParams, ctx: FilterContext) => ({ x_hasdepth: inputOf(p, ctx) ? 1 : 0 }) };
export const depthTextures = { depth: (p: DepthParams, ctx: FilterContext): TexSource => inputOf(p, ctx) };

/** GLSL: `depthAt(uv)` (0 far … 1 near) and `hasDepth()`. */
export const DEPTH = `
float depthAt(vec2 uv){ return texture(t_depth, clamp(uv, 0.0, 1.0)).r; }
bool hasDepth(){
  if (x_hasdepth < 0.5) return false;
  float s = depthAt(vec2(0.5)) + depthAt(vec2(0.2, 0.2)) + depthAt(vec2(0.8, 0.2)) + depthAt(vec2(0.2, 0.8)) + depthAt(vec2(0.8, 0.8))
    + depthAt(vec2(0.5, 0.15)) + depthAt(vec2(0.5, 0.85));
  return s > 0.002;
}`;
