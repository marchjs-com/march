// Hologram: the picture as a projected hologram: tinted light (luminance carried by a cool blue), glowing edges,
// fine rolling scanlines with a slow bright sweep, colour fringes, an unsteady flicker and, now and then, glitch slices
// that jump sideways. The flicker and the slices can flash: under reduced motion / the photosensitivity guard they
// slow below 3 changes a second and soften.
import { defineVideoFilter } from "../filter.ts";

export const hologram = defineVideoFilter({
  type: "hologram",
  label: "Hologram",
  group: "artistic",
  desc: "Projected hologram: blue light, glowing edges, scanlines, colour fringes, flicker and glitch slices.",
  animated: true,
  flashes: true,
  defaults: { color: "#5fd4ff", tint: 0.85, edges: 0.6, scanlines: 0.5, aberration: 0.4, flicker: 0.3, glitch: 0.25, speed: 8 },
  params: {
    color: { kind: "color", label: "Light colour" },
    tint: { min: 0, max: 1, step: 0.01, label: "Tint" },
    edges: { min: 0, max: 1, step: 0.01, label: "Edge glow" },
    scanlines: { min: 0, max: 1, step: 0.01, label: "Scanlines" },
    aberration: { min: 0, max: 1, step: 0.01, label: "Colour fringes" },
    flicker: { min: 0, max: 1, step: 0.01, label: "Flicker" },
    glitch: { min: 0, max: 1, step: 0.01, label: "Glitch slices" },
    speed: { min: 1, max: 20, step: 0.5, unit: "/s", label: "Flicker rate" },
  },
  identity: (p) => !p.tint && !p.edges && !p.scanlines && !p.aberration && !p.flicker && !p.glitch,
  soften: (p, s) => (s >= 1 ? p : { ...p, speed: Math.min(p.speed, 2.5), flicker: p.flicker * s, glitch: p.glitch * s, aberration: p.aberration * (0.5 + 0.5 * s) }),
  glsl: `
vec4 fx(vec2 uv){
  float t = u_time;
  float k = floor(t * p_speed);
  // glitch slices: a few horizontal bands jump sideways for one beat of the flicker
  float band = floor(uv.y * 28.0 + hash1(k) * 3.0);
  float g = step(1.0 - p_glitch * 0.3, hash(vec2(band, k)));
  uv.x += g * (hash(vec2(band, k + 3.1)) - 0.5) * 0.09 * p_glitch;
  // colour fringes (wider inside a slice)
  float ab = p_aberration * 0.005 * (1.0 + g * 2.0);
  vec3 c = vec3(src(uv + vec2(ab, 0.0)).r, src(uv).g, src(uv - vec2(ab, 0.0)).b);
  // light: luminance carried by the hologram colour, a little of the original hue left
  float y = luma(c);
  vec3 holo = p_color * (0.18 + 1.15 * y) + c * 0.12;
  c = mix(c, holo, p_tint);
  // edges (Sobel on luminance) glow in the light colour
  vec2 px = 1.0 / u_res;
  float tl = luma(src(uv + px * vec2(-1, 1)).rgb), tc = luma(src(uv + px * vec2(0, 1)).rgb), tr = luma(src(uv + px * vec2(1, 1)).rgb);
  float ml = luma(src(uv + px * vec2(-1, 0)).rgb), mr = luma(src(uv + px * vec2(1, 0)).rgb);
  float bl = luma(src(uv + px * vec2(-1, -1)).rgb), bc = luma(src(uv + px * vec2(0, -1)).rgb), br = luma(src(uv + px * vec2(1, -1)).rgb);
  float gx = (tr + 2.0 * mr + br) - (tl + 2.0 * ml + bl), gy = (tl + 2.0 * tc + tr) - (bl + 2.0 * bc + br);
  c += p_color * smoothstep(0.08, 0.6, length(vec2(gx, gy))) * p_edges * 1.1;
  // scanlines rolling slowly downwards, and a soft bright sweep
  float sl = 0.5 + 0.5 * sin((uv.y * u_res.y + t * 12.0) * PI * 0.5);
  c *= 1.0 - p_scanlines * 0.32 * sl;
  float sw = fract(uv.y + t * 0.12);
  c += p_color * p_scanlines * 0.18 * smoothstep(0.06, 0.0, abs(sw - 0.5));
  // flicker: smooth steps between random levels, rate p_speed
  float f = mix(hash1(k), hash1(k + 1.0), smoothstep(0.0, 1.0, fract(t * p_speed)));
  c *= 1.0 - p_flicker * 0.4 * f;
  c += p_color * g * 0.08;
  return vec4(clamp(c, 0.0, 1.0), 1.0);
}`,
});
