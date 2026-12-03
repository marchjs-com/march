// 8mm film: home-movie projection — the frame weaves in the gate, dust and the odd scratch pass by at the film's own
// cadence, the light breathes, the stock is warm and faded, and the gate has soft rounded corners.
import { defineVideoFilter } from "../filter.ts";

export const film8mm = defineVideoFilter({
  type: "film-8mm",
  label: "8mm Film",
  group: "retro",
  desc: "Home-movie film: gate weave, dust, scratches, breathing light, warm faded stock, rounded gate.",
  animated: true,
  flashes: true,
  defaults: { fps: 18, weave: 0.4, dust: 0.35, scratches: 0.25, flicker: 0.3, fade: 0.55, grain: 0.35, vignette: 0.5, corners: 0.5 },
  params: {
    fps: { min: 12, max: 24, step: 1, unit: "fps", label: "Frame rate" },
    weave: { min: 0, max: 1, step: 0.01, label: "Gate weave" },
    dust: { min: 0, max: 1, step: 0.01, label: "Dust" },
    scratches: { min: 0, max: 1, step: 0.01, label: "Scratches" },
    flicker: { min: 0, max: 1, step: 0.01, label: "Light flicker" },
    fade: { min: 0, max: 1, step: 0.01, label: "Faded stock" },
    grain: { min: 0, max: 1, step: 0.01, label: "Grain" },
    vignette: { min: 0, max: 1, step: 0.01, label: "Vignette" },
    corners: { min: 0, max: 1, step: 0.01, label: "Gate corners" },
  },
  identity: (p) => !p.weave && !p.dust && !p.scratches && !p.flicker && !p.fade && !p.grain && !p.vignette && !p.corners,
  // under the photosensitivity guard / reduced motion: the light barely moves, the frame stops weaving
  soften: (p, s) => (s >= 1 ? p : { ...p, flicker: p.flicker * s * 0.5, weave: p.weave * s }),
  glsl: `
vec4 fx(vec2 uv){
  float k = floor(u_time * p_fps);
  vec2 a = aspect();
  // gate weave: mostly vertical, a frame-to-frame wander
  vec2 w = vec2(vnoise(vec2(k * 0.23, 3.7)) - 0.5, vnoise(vec2(9.2, k * 0.19)) - 0.5) * vec2(0.003, 0.007) * p_weave;
  vec2 q = uv + w;
  vec3 c = src(q).rgb;
  // warm faded stock: a little less colour, warm mids, lifted blacks, soft highlights
  float y = luma(c);
  c = mix(c, vec3(y), 0.3 * p_fade);
  c = mix(c, c * vec3(1.05, 0.98, 0.82) + vec3(0.06, 0.04, 0.015), p_fade);
  c = mix(c, 0.05 + c * 0.88, p_fade);
  // breathing light: smooth from frame to frame
  float f = mix(hash1(k * 1.37), hash1((k + 1.0) * 1.37), smoothstep(0.0, 1.0, fract(u_time * p_fps))) - 0.5;
  c *= 1.0 + f * 0.18 * p_flicker;
  // dust: sparse specks that change every frame, mostly dark, some bright
  vec2 g = q * a * 18.0 + vec2(hash1(k) * 61.0, hash1(k + 3.1) * 47.0);
  vec2 cell = floor(g), fr = fract(g) - 0.5;
  float h = hash(cell + k * 0.71);
  vec2 off = vec2(hash(cell + k + 7.1), hash(cell + k + 3.3)) - 0.5;
  float r = mix(0.03, 0.11, hash(cell * 1.7 + k));
  vec2 dv = (fr - off * 0.6) * vec2(1.0, mix(0.6, 1.6, hash(cell + 9.9)));
  float d = (1.0 - smoothstep(r * 0.4, r, length(dv))) * step(1.0 - 0.05 * p_dust, h);
  c = mix(c, hash(cell + 1.3) > 0.75 ? vec3(0.95, 0.93, 0.88) : c * 0.15, d * 0.85);
  // scratches: thin vertical lines that live for a few frames and drift slightly
  for (int i = 0; i < 3; i++){
    float fi = float(i);
    float life = floor(u_time * 1.3 + fi * 0.41);
    float on = step(1.0 - 0.75 * p_scratches, hash1(life * 3.1 + fi * 17.0));
    float x = 0.08 + 0.84 * hash1(life * 7.7 + fi * 5.3) + (vnoise(vec2(k * 0.3, fi * 4.0)) - 0.5) * 0.008;
    float wd = (0.6 + 0.9 * hash1(life + fi)) / u_res.x;
    float ln = (1.0 - smoothstep(0.0, wd, abs(q.x - x))) * (0.45 + 0.55 * vnoise(vec2(q.y * 6.0, k + fi * 9.0)));
    c = mix(c, vec3(0.9, 0.88, 0.82), ln * on * 0.5);
  }
  // grain at the film's cadence
  c += (hash(floor(uv * u_res * 0.7) + k * 13.1) - 0.5) * 0.09 * p_grain;
  // vignette: the projector's hot centre
  vec2 v = (uv - 0.5) * vec2(a.x, 1.0);
  c *= 1.0 - p_vignette * 0.55 * smoothstep(0.25, 1.05, length(v));
  // rounded gate
  float rr = 0.14 * p_corners;
  float gd = sdBox(v, vec2(0.5 * a.x, 0.5) - rr) - rr;
  c *= p_corners > 0.0 ? 1.0 - smoothstep(-2.0 / u_res.y, 0.0, gd) : 1.0;
  return vec4(clamp(c, 0.0, 1.0), 1.0);
}`,
});
