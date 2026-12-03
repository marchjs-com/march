// Waveform ring: the sound's waveform (64 samples, −1…1, in the data param `wave`, e.g. from march/audio) drawn as a
// glowing ring whose radius follows the wave (mirrored, so it closes seamlessly) or as a line across the frame.
// Audio: bass swells the ring, mid turns it, treble sharpens and thickens the line, level brightens.
import { defineVideoFilter } from "../filter.ts";
import { GEN_GLSL, REACT_DEFAULTS, blendParams, fixedArray, paletteParams, reactParams } from "../generative-kit.ts";

export const WAVE_SAMPLES = 64;

export const waveformRing = defineVideoFilter({
  type: "waveform-ring",
  label: "Waveform ring",
  group: "visualizer",
  desc: "The audio waveform as a glowing ring or line.",
  animated: true,
  defaults: {
    shape: "ring", center: [0.5, 0.5] as [number, number], radius: 0.22, gain: 1, thickness: 1, glow: 0.6, rotation: 0, spin: 0.1,
    wave: [] as number[],
    blend: "screen", opacity: 1, colorA: "#6ee7ff", colorB: "#b28cff", colorC: "#ffffff", ...REACT_DEFAULTS,
  },
  params: {
    shape: { kind: "choice", options: ["ring", "line"], labels: ["Ring", "Line"], label: "Shape" },
    center: { kind: "point", label: "Centre" },
    radius: { min: 0.05, max: 0.45, step: 0.005, label: "Radius" },
    gain: { min: 0, max: 2, step: 0.01, label: "Gain" },
    thickness: { min: 0.2, max: 4, step: 0.05, label: "Thickness" },
    glow: { min: 0, max: 1, step: 0.01, label: "Glow" },
    rotation: { min: -180, max: 180, step: 1, centered: true, unit: "°", label: "Rotation" },
    spin: { min: -1, max: 1, step: 0.01, centered: true, label: "Spin" },
    wave: { kind: "data", label: "Waveform (64 samples)" },
    ...blendParams, ...paletteParams, ...reactParams,
  },
  identity: (p) => !p.opacity,
  uniforms: {
    decl: `uniform float u_wave[${WAVE_SAMPLES}];`,
    set: (p) => ({ u_wave: fixedArray(p.wave, WAVE_SAMPLES) }),
  },
  glsl: `${GEN_GLSL}
float wvAt(float x){
  float f = clamp(x, 0.0, 1.0) * ${WAVE_SAMPLES - 1}.0;
  int i = int(floor(f)), j = min(i + 1, ${WAVE_SAMPLES - 1});
  return mix(u_wave[i], u_wave[j], fract(f));
}
vec4 fx(vec2 uv){
  vec3 base = src(uv).rgb;
  vec2 asp = aspect();
  float th = 0.0035 * p_thickness * (1.0 + p_treble * 1.2);
  float dist, tc;
  if (p_shape < 0.5) {
    vec2 d = (uv - p_center) * asp;
    float a = atan(d.y, d.x) + radians(p_rotation) + u_time * p_spin * 0.6 + p_mid * 0.8 * sin(u_time * 0.5);
    float x = 1.0 - abs(2.0 * fract(a / TAU) - 1.0);
    float R = p_radius * (1.0 + p_bass * 0.3) + wvAt(x) * p_gain * 0.12;
    dist = abs(length(d) - R);
    tc = x;
  } else {
    float x = uv.x;
    float y = p_center.y + wvAt(x) * p_gain * 0.2 * (1.0 + p_bass * 0.3);
    float slope = (wvAt(x + 0.5 / ${WAVE_SAMPLES}.0) - wvAt(x - 0.5 / ${WAVE_SAMPLES}.0)) * ${WAVE_SAMPLES}.0 * p_gain * 0.2 / asp.x;
    dist = abs(uv.y - y) / sqrt(1.0 + slope * slope);
    tc = x;
  }
  float aa = 1.0 / u_res.y;
  float core = 1.0 - smoothstep(th, th + aa * 1.5, dist);
  float glow = exp(-dist / (th * 3.0 + 0.012 * p_glow)) * p_glow * 0.7;
  vec3 col = gPal(tc);
  vec3 layer = col * glow + mix(col, p_colorC, 0.55) * core;
  layer *= 1.0 + p_level * 0.8;
  return vec4(gBlend(base, layer), 1.0);
}`,
});
