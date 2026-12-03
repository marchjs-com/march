// Projection: the picture as if thrown by a projector onto a wall: a keystoned (trapezoid) frame, a bright hotspot
// falling off to the corners, the wall's own texture (plaster, brick, concrete, fabric) showing through the light, a
// slightly soft focus, the dim wall around it, and dust motes catching the beam where the picture is bright.
import { defineVideoFilter } from "../filter.ts";

export const projection = defineVideoFilter({
  type: "projection",
  label: "Projection",
  group: "look",
  desc: "Projected on a wall: keystone, light falloff, the wall's texture and dust in the beam.",
  animated: true,
  defaults: { size: 0.86, keystone: 0.25, falloff: 0.5, surface: "plaster", texture: 0.5, focus: 0.25, dust: 0.4, ambient: 0.15, wall: "#d9d2c5" },
  params: {
    size: { min: 0.4, max: 1, step: 0.01, label: "Picture size" },
    keystone: { min: -1, max: 1, step: 0.01, centered: true, label: "Keystone" },
    falloff: { min: 0, max: 1, step: 0.01, label: "Light falloff" },
    surface: { kind: "choice", options: ["plaster", "brick", "concrete", "fabric"], labels: ["Plaster", "Brick", "Concrete", "Fabric"], label: "Surface" },
    texture: { min: 0, max: 1, step: 0.01, label: "Surface texture" },
    focus: { min: 0, max: 1, step: 0.01, label: "Softness" },
    dust: { min: 0, max: 1, step: 0.01, label: "Dust in the beam" },
    ambient: { min: 0, max: 1, step: 0.01, label: "Room light" },
    wall: { kind: "color", label: "Wall colour" },
  },
  glsl: `
// the wall's albedo (around 1) at a point in frame-height units
float pjSurface(vec2 w){
  if (p_surface < 0.5) return 0.94 + 0.08 * (fbm(w * 6.0) - 0.5) + 0.07 * (vnoise(w * 160.0) - 0.5);
  if (p_surface < 1.5) {
    vec2 b = w * vec2(5.5, 11.0);
    b.x += 0.5 * mod(floor(b.y), 2.0);
    vec2 f = fract(b), id = floor(b);
    float mortar = smoothstep(0.0, 0.06, min(min(f.x, 1.0 - f.x) * 0.5, min(f.y, 1.0 - f.y)));
    float tone = 0.86 + 0.16 * hash(id) + 0.06 * (vnoise(w * 90.0) - 0.5);
    return mix(0.7, tone, mortar);
  }
  if (p_surface < 2.5) {
    float pores = smoothstep(0.78, 0.9, vnoise(w * 70.0)) * 0.18;
    return 0.9 + 0.12 * (fbm(w * 3.0) - 0.5) - pores + 0.05 * (vnoise(w * 200.0) - 0.5);
  }
  vec2 q = w * 260.0;
  float weave = 0.5 + 0.25 * (sin(q.x) * sin(q.y * 0.5 + PI * step(0.0, sin(q.x * 0.5)))) ;
  return 0.9 + 0.12 * (weave - 0.5) + 0.04 * (fbm(w * 8.0) - 0.5);
}
vec4 fx(vec2 uv){
  vec2 asp = aspect();
  vec2 p = uv - 0.5;
  // keystone: the frame is wider at the top (keystone > 0) or at the bottom, and the far side a little dimmer
  float k = p_keystone * 0.3;
  float wy = 1.0 + k * (p.y / (0.5 * p_size));
  vec2 q = vec2(p.x / (p_size * wy), p.y / p_size) + 0.5;
  float inside = smoothstep(0.0, 0.003, min(min(q.x, 1.0 - q.x), min(q.y, 1.0 - q.y)));
  // a slightly soft lens
  vec2 r = vec2(p_focus * 0.0035) * vec2(1.0, asp.x);
  vec3 img = src(q).rgb * 0.4 + 0.15 * (src(q + vec2(r.x, 0.0)).rgb + src(q - vec2(r.x, 0.0)).rgb + src(q + vec2(0.0, r.y)).rgb + src(q - vec2(0.0, r.y)).rgb);
  // light: the hotspot and its falloff, the farther edge dimmer
  vec2 h = (q - 0.5) * vec2(asp.x, 1.0);
  float fall = mix(1.0, 1.12 - 0.9 * dot(h, h), p_falloff) * (1.0 - abs(k) * 0.35 * (p.y * sign(k) + 0.5) * p_falloff);
  vec3 light = img * max(fall, 0.0) * inside;
  // the wall reflects the light and the room's own light, with its texture
  vec2 w = uv * asp;
  float alb = mix(1.0, pjSurface(w), p_texture);
  vec3 wall = p_wall;
  vec3 c = wall * alb * (light * 1.08 + p_ambient * 0.22 + 0.02);
  // dust: motes drifting slowly through the beam, lit where the picture is bright
  float motes = 0.0;
  for (int i = 0; i < 3; i++) {
    float L = float(i);
    vec2 P = w * (9.0 + L * 7.0) + vec2(u_time * (0.05 + L * 0.03), u_time * (0.11 - L * 0.025));
    P += 0.3 * vec2(sin(u_time * 0.3 + L), cos(u_time * 0.23 + L * 2.0));
    vec2 cell = floor(P), f = fract(P) - (0.2 + 0.6 * vec2(hash(cell + L), hash(cell + L + 5.0)));
    float tw = 0.6 + 0.4 * sin(u_time * (1.0 + hash(cell) * 2.0) + hash(cell + 2.0) * TAU);
    motes += smoothstep(0.05 - L * 0.012, 0.0, length(f)) * step(0.82, hash(cell + 11.0 + L)) * tw;
  }
  c += p_dust * motes * 0.55 * luma(light) * vec3(1.0, 0.97, 0.9);
  return vec4(clamp(c, 0.0, 1.0), 1.0);
}`,
});
