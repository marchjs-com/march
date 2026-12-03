// Lens flare: ghosts (reflections between lens elements, mirrored through the centre) and a halo ring. "highlights":
// they come from the picture's own bright areas, so they follow the sun or a lamp as it moves; "point": a light source
// at `position`, with a glow and a fine starburst, brighter when the point sits on something bright.
import { defineVideoFilter } from "../filter.ts";
import { blurPasses } from "../composite-kit.ts";

const SOURCES = ["highlights", "point"] as const;

export const lensFlare = defineVideoFilter({
  type: "lens-flare",
  label: "Lens flare",
  group: "cinematic",
  desc: "Ghosts and a halo from the brightest areas, or from a light at a chosen point.",
  defaults: { source: "highlights" as (typeof SOURCES)[number], position: [0.28, 0.22] as readonly [number, number],
    threshold: 0.85, intensity: 0.7, halo: 0.5, color: "#ffd7a8" },
  params: {
    source: { kind: "choice", options: SOURCES, labels: ["Bright areas", "Point"], label: "Light from" },
    position: { kind: "point", label: "Light position" },
    threshold: { min: 0.5, max: 0.98, step: 0.01, label: "Highlight threshold" },
    intensity: { min: 0, max: 2, step: 0.01 },
    halo: { min: 0, max: 1, step: 0.01 },
    color: { kind: "color" },
  },
  identity: (p) => p.intensity <= 0,
  passes: [
    {
      scale: 0.25,
      glsl: `
vec4 fx(vec2 uv){
  if (p_source > 0.5) return vec4(0.0, 0.0, 0.0, 1.0);
  vec2 e = 0.75 / u_res;
  vec3 c = max(max(src(uv + e).rgb, src(uv - e).rgb), max(src(uv + vec2(e.x, -e.y)).rgb, src(uv - vec2(e.x, -e.y)).rgb));
  return vec4(c * smoothstep(p_threshold, mix(p_threshold, 1.0, 0.6) + 0.01, luma(c)), 1.0);
}`,
    },
    {
      // ghosts: the highlights scaled through the centre (negative scales mirror), each with its own tint and fringe
      scale: 0.25,
      glsl: `
vec3 ghostAt(vec2 q, vec2 dir){
  float w = smoothstep(0.62, 0.25, length(q - 0.5));
  return vec3(src(q + dir).r, src(q).g, src(q - dir).b) * w;
}
vec4 fx(vec2 uv){
  if (p_source > 0.5) return vec4(0.0, 0.0, 0.0, 1.0);
  vec2 c = uv - 0.5;
  vec2 dir = normalize(c + 1e-5) * 0.006;
  vec3 g = vec3(0.0);
  g += ghostAt(0.5 + c * -0.45, dir) * vec3(0.55, 0.8, 1.0);
  g += ghostAt(0.5 + c * -0.9, dir) * vec3(1.0, 0.75, 0.45) * 0.8;
  g += ghostAt(0.5 + c * -1.7, dir) * vec3(0.6, 1.0, 0.7) * 0.6;
  g += ghostAt(0.5 + c * 0.6, dir) * vec3(0.85, 0.6, 1.0) * 0.5;
  g += ghostAt(0.5 + c * -0.25, dir) * vec3(1.0, 0.9, 0.8) * 0.35;
  // the halo: a ring of the mirrored highlights, strongest at the rim
  vec2 a = vec2(u_res.x / u_res.y, 1.0);
  vec2 m = 0.5 - c;
  vec2 hv = normalize((m - 0.5) * a + 1e-5) / a * 0.42;
  vec2 hq = m + hv;
  float hw = pow(max(1.0 - length((hq - 0.5) * a) / 0.75, 0.0), 4.0);
  g += vec3(src(hq + dir * 2.0).r, src(hq).g, src(hq - dir * 2.0).b) * hw * p_halo * 1.6;
  return vec4(g * 0.7, 1.0);
}`,
    },
    ...blurPasses("0.012", { rounds: 1, scale: 0.25 }),
    {
      glsl: `
vec4 fx(vec2 uv){
  vec4 o = orig(uv);
  vec3 col = p_color / max(max(p_color.r, max(p_color.g, p_color.b)), 0.05);
  vec3 fl = src(uv).rgb * col * 2.2;
  if (p_source > 0.5){
    vec2 a = vec2(u_res.x / u_res.y, 1.0);
    vec2 L = p_position, C = vec2(0.5);
    vec2 p = uv * a, l = L * a;
    // brighter when the light sits on a bright spot of the picture
    float on = mix(0.45, 1.0, smoothstep(0.25, 0.9, luma(orig(L).rgb)));
    float d = length(p - l);
    float ang = atan(p.y - l.y, p.x - l.x);
    float rays = pow(vnoise(vec2(ang * 9.0, 0.0)) * 0.6 + vnoise(vec2(ang * 23.0, 3.0)) * 0.4, 3.0);
    vec3 f = col * (exp(-d * 14.0) * 0.9 + exp(-d * 60.0) * 0.8 + rays * exp(-d * 5.0) * 0.5);
    // ghost discs along the line from the light through the centre, soft with a brighter rim
    vec3 tints[5] = vec3[5](vec3(0.6, 0.85, 1.0), vec3(1.0, 0.7, 0.4), vec3(0.65, 1.0, 0.75), vec3(0.85, 0.6, 1.0), vec3(1.0, 0.9, 0.7));
    float ks[5] = float[5](0.35, 0.7, 1.25, 1.55, 2.1);
    float rs[5] = float[5](0.03, 0.06, 0.025, 0.11, 0.05);
    for (int i = 0; i < 5; i++){
      vec2 gp = (L + (C - L) * ks[i]) * a;
      float r = rs[i], dd = length(p - gp);
      float disc = smoothstep(r, r * 0.6, dd) * (0.4 + 0.6 * smoothstep(r * 0.4, r, dd));
      f += tints[i] * col * disc * 0.18;
    }
    float hr = length(l - C * a) * 0.9 + 0.12;
    float hx = (length(p - C * a) - hr) * 28.0;
    f += col * exp(-hx * hx) * 0.12 * p_halo;
    fl += f * on;
  }
  return vec4(screen(o.rgb, clamp(fl * p_intensity, 0.0, 1.0)), o.a);
}`,
    },
  ],
});
