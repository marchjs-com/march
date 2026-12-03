// Silent film: hand-cranked black and white (or sepia) — hard contrast, frames that hang a beat too long now and then
// (its own previous output held), dust and a stray hair, an iris closing in on the picture, and wavering light with
// the odd overexposed frame.
import { defineVideoFilter } from "../filter.ts";

export const silentFilm = defineVideoFilter({
  type: "silent-film",
  label: "Silent Film",
  group: "retro",
  desc: "Hand-cranked black and white: hard contrast, uneven frame rate, dust and hair, iris, flicker.",
  animated: true,
  flashes: true,
  feedback: true,
  defaults: { tone: "mono", contrast: 0.6, judder: 0.5, dust: 0.4, iris: 0.35, flicker: 0.4, grain: 0.3 },
  params: {
    tone: { kind: "choice", options: ["mono", "sepia"], labels: ["Black and white", "Sepia"], label: "Tone" },
    contrast: { min: 0, max: 1, step: 0.01, label: "Contrast" },
    judder: { min: 0, max: 1, step: 0.01, label: "Uneven frame rate" },
    dust: { min: 0, max: 1, step: 0.01, label: "Dust and hair" },
    iris: { min: 0, max: 1, step: 0.01, label: "Iris" },
    flicker: { min: 0, max: 1, step: 0.01, label: "Flicker" },
    grain: { min: 0, max: 1, step: 0.01, label: "Grain" },
  },
  // the flicker slows to a gentle breath without flashes; frames stop hanging
  soften: (p, s) => (s >= 1 ? p : { ...p, flicker: p.flicker * s * 0.4, judder: p.judder * s }),
  glsl: `
vec4 fx(vec2 uv){
  // hold the previous frame now and then (decided once for the whole frame)
  float hold = step(0.35 + 0.5 * (1.0 - p_judder), hash1(u_frame * 0.731 + 1.3)) * step(2.0, u_frame) * step(0.001, p_judder);
  if (hold > 0.5) return back(uv);
  float k = floor(u_time * 16.0);
  vec2 a = aspect();
  vec2 w = vec2(hash1(k * 2.1) - 0.5, hash1(k * 3.7 + 1.0) - 0.5) * vec2(0.002, 0.005) * (0.3 + p_judder);
  vec2 q = uv + w;
  float y = luma(src(q).rgb);
  // hard, slightly crushed contrast
  y = clamp((y - 0.5) * (1.0 + 0.9 * p_contrast) + 0.5, 0.0, 1.0);
  y = mix(y, y * y * (3.0 - 2.0 * y), 0.6 * p_contrast);
  // flicker: smooth wavering plus a rare overexposed frame
  float tf = u_time * 12.0;
  float f = mix(hash1(floor(tf)), hash1(floor(tf) + 1.0), smoothstep(0.0, 1.0, fract(tf))) - 0.5;
  float flash = step(0.96, hash1(floor(tf) * 1.91 + 4.0));
  y = y * (1.0 + f * 0.3 * p_flicker) + flash * 0.18 * p_flicker * (1.0 - y);
  // grain
  y += (hash(floor(uv * u_res * 0.8) + k * 7.7) - 0.5) * 0.12 * p_grain;
  // dust: specks per frame, dark and bright
  vec2 g = q * a * 16.0 + vec2(hash1(k + 0.5) * 53.0, hash1(k + 7.5) * 41.0);
  vec2 cell = floor(g), fr = fract(g) - 0.5;
  vec2 off = vec2(hash(cell + k + 2.1), hash(cell + k + 5.3)) - 0.5;
  float r = mix(0.03, 0.12, hash(cell * 1.3 + k));
  float d = (1.0 - smoothstep(r * 0.4, r, length(fr - off * 0.6))) * step(1.0 - 0.06 * p_dust, hash(cell + k * 0.37));
  y = mix(y, hash(cell + 4.4) > 0.6 ? 0.96 : 0.04, d * 0.85);
  // a hair in the gate: a thin curl that stays for a moment
  float hl = floor(u_time * 0.8);
  if (hash1(hl * 5.3) < 0.55 * p_dust){
    vec2 hc = vec2(0.15 + 0.7 * hash1(hl * 1.7), 0.15 + 0.7 * hash1(hl * 2.9));
    vec2 hp = rot((q - hc) * a, hash1(hl * 8.1) * TAU);
    float hd = abs(hp.y - 0.018 * sin(hp.x * 40.0 + hl) - 0.6 * hp.x * hp.x);
    float hairMask = (1.0 - smoothstep(0.0, 1.6 / u_res.y, hd)) * (1.0 - smoothstep(0.05, 0.08, abs(hp.x)));
    y = mix(y, 0.05, hairMask * 0.8);
  }
  // iris: a soft circle closing in
  float rad = mix(1.25, 0.42, p_iris);
  y *= 1.0 - smoothstep(rad - 0.22, rad, length((uv - 0.5) * a));
  y = clamp(y, 0.0, 1.0);
  vec3 sep = mix(mix(vec3(0.07, 0.045, 0.025), vec3(0.6, 0.46, 0.31), smoothstep(0.0, 0.6, y)), vec3(1.0, 0.95, 0.84), smoothstep(0.55, 1.0, y));
  vec3 c = p_tone > 0.5 ? sep : vec3(y) * vec3(0.99, 1.0, 1.02);
  return vec4(clamp(c, 0.0, 1.0), 1.0);
}`,
});
