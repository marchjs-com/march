// Mirror: flips the picture horizontally (a selfie camera reads the right way round) and / or vertically.
import { defineVideoFilter } from "../filter.ts";

export const mirror = defineVideoFilter({
  type: "mirror",
  label: "Mirror",
  group: "camera",
  desc: "Flips the picture horizontally and / or vertically.",
  defaults: { horizontal: true, vertical: false },
  params: { horizontal: { kind: "bool" }, vertical: { kind: "bool" } },
  identity: (p) => !p.horizontal && !p.vertical,
  glsl: `
vec4 fx(vec2 uv){
  if (p_horizontal > 0.5) uv.x = 1.0 - uv.x;
  if (p_vertical > 0.5) uv.y = 1.0 - uv.y;
  return src(uv);
}`,
});
