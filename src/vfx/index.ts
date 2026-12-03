// march/vfx: real-time video filters on the GPU. A chain is plain JSON (`[{ type, params, on?, mix? }]`), each filter
// its own module (march/vfx/filters/<name>, registering itself), drawn per frame by videoFx() on the motion clock.
//   import { videoFx } from "march/vfx";
//   import { vhs } from "march/vfx/filters/vhs";
//   const fx = videoFx(canvas, { source: video, filters: () => [vhs({ tracking: 0.3 })] });
// Plugin point: defineVideoFilter({ type, label, group, defaults, params, glsl: "vec4 fx(vec2 uv){ … }" }).
export {
  defineVideoFilter, videoFilterDef, videoFilterTypes, onVideoFilter, videoFilterLoader, ensureVideoFilters, inertFilter,
  hexRgb, uniformType, uniformValue, at, maskUniforms,
  type FilterMask,
  type VideoFilter, type VideoFilterDef, type VideoParam, type NumberParam, type ChoiceParam, type BoolParam, type ColorParam,
  type PointParam, type DataParam, type VideoGroup, type FilterContext, type FilterPass, type TexSource, type FilterList, type Animated,
} from "./filter.ts";
export { videoFx, type VideoFx, type VideoFxOptions, type VideoFxStats, type VideoSource } from "./renderer.ts";
export { fragmentFor, parseShaderLog, PRELUDE, type ShaderError } from "./glsl.ts";
