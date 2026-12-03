// Auto white balance: estimates the scene's light colour on the GPU and neutralises it, every frame.
//   pass 0 (1/32 size): each texel is the box average of its 32×32 block (16 bilinear taps = 64 pixels per block);
//   pass 1 (full size): 16 taps of that tiny image give the gray-world average (mean colour) and the white patch
//   (the brightest block); the illuminant estimate becomes per-channel gains in linear light that keep luminance,
//   clamped to ½…2 so a frame filled with one colour (a red wall, the sky) is not pushed to grey.
// The estimate has no memory (no feedback buffer): it is a whole-frame average, so it moves slowly as long as the
// picture does and re-adapts on the very next frame after a scene cut, without a visible drift from the previous
// shot. A component wanting a hold or a slower fade feeds `sceneDetector` (march/vfx/analysis) with
// `videoFx().sample(64, 36)` and keyframes `strength` (or `mix`) itself, e.g. ramping it up again after `cut`.
import { defineVideoFilter } from "../filter.ts";

export const autoWhiteBalance = defineVideoFilter({
  type: "auto-white-balance",
  label: "Auto white balance",
  group: "color",
  desc: "Neutralise the colour of the light automatically (gray world, white patch or both).",
  defaults: { strength: 0.8, method: "mixed" },
  params: {
    strength: { min: 0, max: 1, step: 0.01 },
    method: { kind: "choice", options: ["gray-world", "white-patch", "mixed"], labels: ["Gray world", "White patch", "Mixed"] },
  },
  identity: (p) => !p.strength,
  passes: [
    {
      scale: 1 / 32,
      glsl: `
vec4 fx(vec2 uv){
  vec2 px = 1.0 / u_res;
  vec3 s = vec3(0.0);
  for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) s += src(uv + ((vec2(float(i), float(j)) + 0.5) / 4.0 - 0.5) * px).rgb;
  return vec4(s / 16.0, 1.0);
}`,
    },
    {
      glsl: `
vec4 fx(vec2 uv){
  vec3 sum = vec3(0.0), bright = vec3(0.0);
  float bl = -1.0;
  for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) {
    vec3 c = pow(src((vec2(float(i), float(j)) + 0.5) / 4.0).rgb, vec3(2.2));
    sum += c;
    float l = luma(c);
    if (l > bl) { bl = l; bright = c; }
  }
  vec3 gw = sum / 16.0;
  vec3 ill = p_method < 0.5 ? gw : p_method < 1.5 ? bright : mix(gw, bright, 0.5);
  ill = max(ill, vec3(1e-4));
  vec3 gain = mix(vec3(1.0), clamp(vec3(luma(ill)) / ill, 0.5, 2.0), p_strength);
  vec4 o = orig(uv);
  return vec4(pow(clamp(pow(o.rgb, vec3(2.2)) * gain, 0.0, 1.0), vec3(1.0 / 2.2)), o.a);
}`,
    },
  ],
});
