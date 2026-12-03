// Flow field: silky lines that stream along a slowly turning curl-noise flow. Emitters scattered over the frame (or
// over the bright parts of the input) release ink every frame; the ink is carried by the flow and fades, so each
// emitter draws a streamline that bends as the field changes. The ink density and the flow direction live in the
// filter's state buffer (one state pass a frame); the second pass draws them. Audio: bass pushes the flow, mid stirs
// it, treble wakes more emitters, level brightens.
import { defineVideoFilter } from "../filter.ts";
import { GEN_GLSL, REACT_DEFAULTS, blendParams, paletteParams, reactParams } from "../generative-kit.ts";

export const flowField = defineVideoFilter({
  type: "flow-field",
  label: "Flow field",
  group: "generative",
  desc: "Streamlines of ink carried by a turning curl-noise flow, with fading trails.",
  animated: true,
  state: { scale: 1 },
  defaults: {
    speed: 0.5, scale: 2, flow: 0.5, decay: 0.965, density: 0.5, glow: 0.5, source: "dots",
    blend: "replace", opacity: 1, colorA: "#070b1c", colorB: "#3fb8ff", colorC: "#ffd9a8", ...REACT_DEFAULTS,
  },
  params: {
    speed: { min: 0, max: 2, step: 0.01, label: "Field speed" },
    scale: { min: 0.5, max: 6, step: 0.1, label: "Field scale" },
    flow: { min: 0, max: 1, step: 0.01, label: "Flow" },
    decay: { min: 0.8, max: 0.995, step: 0.001, label: "Trail length" },
    density: { min: 0, max: 1, step: 0.01, label: "Emitters" },
    glow: { min: 0, max: 1, step: 0.01, label: "Glow" },
    source: { kind: "choice", options: ["dots", "input"], labels: ["Scattered", "Bright parts of the input"], label: "Emitters on" },
    ...blendParams, ...paletteParams, ...reactParams,
  },
  identity: (p) => !p.opacity,
  passes: [
    { target: "state", glsl: `
float ffPsi(vec2 p, float t){
  return vnoise(p + vec2(t * 0.11, -t * 0.07)) + 0.5 * vnoise(p * 2.03 - vec2(t * 0.13, t * 0.05)) + 0.25 * vnoise(p * 4.1 + t * 0.2);
}
vec2 ffVel(vec2 p, float t){
  float e = 0.02;
  float a = ffPsi(p + vec2(0.0, e), t) - ffPsi(p - vec2(0.0, e), t);
  float b = ffPsi(p + vec2(e, 0.0), t) - ffPsi(p - vec2(e, 0.0), t);
  return vec2(a, -b) / (2.0 * e);
}
// state pass (r: ink density, g: flow direction 0–1): carry last frame's ink along the flow, fade it, add new ink
vec4 fx(vec2 uv){
  vec2 asp = aspect();
  float t = u_time * p_speed * (1.0 + p_mid * 1.5) + p_mid * 1.5 * sin(u_time * 0.7);
  vec2 v = ffVel(uv * asp * p_scale, t);
  // semi-Lagrangian: the ink here came from upstream (bilinear read of the float state)
  float stepLen = (0.0008 + p_flow * 0.004) * (1.0 + p_bass * 2.5);
  vec2 prev = uv - v * stepLen / asp;
  vec4 s = state(prev);
  float d = s.a < 0.5 ? 0.0 : max(s.r * p_decay - 0.001, 0.0);
  // emitters: one per grid cell, slowly replaced
  float cellPx = mix(64.0, 14.0, p_density);
  vec2 P = gl_FragCoord.xy / cellPx;
  vec2 cell = floor(P);
  float epoch = floor(u_time * 0.2 + hash(cell) * 7.0);
  vec2 o = 0.2 + 0.6 * vec2(hash(cell + epoch * 1.31), hash(cell + 9.7 + epoch * 0.73));
  float dist = length((P - cell - o) * cellPx);
  float alive = step(0.35 - p_treble * 0.3, hash(cell + epoch * 3.17 + 0.5));
  float life = sin(PI * fract(u_time * 0.2 + hash(cell) * 7.0));
  float w = p_source > 0.5 ? smoothstep(0.25, 0.85, luma(src((cell + o) * cellPx / u_res).rgb)) : 1.0;
  float ink = smoothstep(2.2, 0.4, dist) * alive * w * (0.55 + 0.45 * life) * (0.7 + 0.6 * p_treble);
  return vec4(min(1.0, d + ink), 0.5 + 0.5 * normalize(v + 1e-6), 1.0);
}` },
    { glsl: `${GEN_GLSL}
// the picture: the direction of the flow picks the hue, the density the brightness
vec4 fx(vec2 uv){
  vec4 s = state(uv);
  float d = s.a < 0.5 ? 0.0 : clamp(s.r, 0.0, 1.0), dir = atan(s.b - 0.5, s.g - 0.5) / TAU + 0.5;
  vec3 line = mix(p_colorB, p_colorC, smoothstep(0.15, 0.85, 0.5 + 0.5 * sin(dir * TAU + u_time * 0.1)));
  float b = pow(d, 0.75) * (0.8 + 0.6 * p_glow) * (1.0 + p_level * 0.8);
  vec3 layer = p_colorA + line * b + p_colorC * smoothstep(0.7, 1.0, d) * 0.35 * p_glow;
  return vec4(gBlend(src(uv).rgb, layer), 1.0);
}` },
  ],
});
