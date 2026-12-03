// Reaction-diffusion: two chemicals (Gray-Scott) feed, react and diffuse into living patterns: coral branches,
// dividing cells, mazes, spots. U and V live in the filter's state buffer (r, g; half float where the GPU allows) at
// half resolution and take four steps a frame (one state pass each); the last pass draws them. Seeds: scattered
// drops or the bright parts of the input (which keep feeding it, so the pattern grows over the picture).
// Audio: bass drops new seeds, mid bends feed/kill, treble shimmers the colour, level lights it.
import { defineVideoFilter } from "../filter.ts";
import { GEN_GLSL, REACT_DEFAULTS, blendParams, paletteParams, reactParams } from "../generative-kit.ts";

/** Feed / kill rates of each preset (Gray-Scott, Du = 1, Dv = 0.5, 9-point Laplacian). */
export const RD_PRESETS = {
  coral: [0.0545, 0.062],
  mitosis: [0.0367, 0.0649],
  maze: [0.029, 0.057],
  spots: [0.03, 0.062],
} as const;
const NAMES = Object.keys(RD_PRESETS) as (keyof typeof RD_PRESETS)[];
const fk = (i: number): string => { const v = RD_PRESETS[NAMES[i]!]; return `vec2(${v[0].toFixed(4)}, ${v[1].toFixed(4)})`; };
/** Simulation steps per frame (one state pass each). */
export const STEPS = 4;

// a state pass: seed (empty buffer), this frame's seeds (spread over the steps), one Gray-Scott step, wrapping edges
const STEP = `
vec2 rdAt(ivec2 p, ivec2 sz){ vec4 s = texelFetch(u_state, (p + sz) % sz, 0); return s.a < 0.5 ? vec2(1.0, 0.0) : s.rg; }
vec4 fx(vec2 uv){
  ivec2 sz = textureSize(u_state, 0), p = ivec2(gl_FragCoord.xy);
  vec4 s0 = texelFetch(u_state, p, 0);
  float bright = smoothstep(0.55, 0.95, luma(src(uv).rgb));
  if (s0.a < 0.5) {
    // first frame (or a new size): drops, or the bright parts of the input
    vec2 c = floor(gl_FragCoord.xy / 7.0);
    float d0 = step(0.93, hash(c + 3.3)) * step(length(fract(gl_FragCoord.xy / 7.0) - 0.5), 0.4);
    float V0 = p_seed > 0.5 ? max(bright * step(0.5, hash(gl_FragCoord.xy)), d0 * 0.3) : d0;
    return vec4(1.0 - V0 * 0.5, V0, 0.0, 1.0);
  }
  vec2 c = rdAt(p, sz);
  vec2 lap = -c
    + 0.2 * (rdAt(p + ivec2(1, 0), sz) + rdAt(p - ivec2(1, 0), sz) + rdAt(p + ivec2(0, 1), sz) + rdAt(p - ivec2(0, 1), sz))
    + 0.05 * (rdAt(p + ivec2(1, 1), sz) + rdAt(p - ivec2(1, 1), sz) + rdAt(p + ivec2(1, -1), sz) + rdAt(p + ivec2(-1, 1), sz));
  vec2 f = p_preset < 0.5 ? ${fk(0)} : p_preset < 1.5 ? ${fk(1)} : p_preset < 2.5 ? ${fk(2)} : ${fk(3)};
  // mid: a slow breathing of the kill rate
  f.y += p_mid * 0.0022 * sin(u_time * 0.8 + float(p.x) * 0.004);
  float r = c.x * c.y * c.y;
  float U = c.x + p_speed * (1.0 * lap.x - r + f.x * (1.0 - c.x));
  float V = c.y + p_speed * (0.5 * lap.y + r - (f.x + f.y) * c.y);
  // the input keeps feeding the pattern
  if (p_seed > 0.5) { float a = p_inject * ${(0.06 / STEPS).toFixed(4)} * bright; V += a; U -= a; }
  // scattered drops now and then (more and bigger with the bass)
  vec2 cell = floor(gl_FragCoord.xy / 24.0);
  float epoch = floor(u_time * (0.6 + p_bass * 3.0));
  float pick = step(0.995 - p_inject * 0.01 - p_bass * 0.03, hash(cell + epoch * 1.618));
  float rr = length(gl_FragCoord.xy - (cell + 0.25 + 0.5 * vec2(hash(cell + epoch), hash(cell - epoch))) * 24.0);
  float drop = pick * smoothstep(2.5 + p_bass * 3.0, 1.0, rr);
  V = max(V, drop * 0.5); U = min(U, 1.0 - drop * 0.5);
  return vec4(clamp(U, 0.0, 1.0), clamp(V, 0.0, 1.0), 0.0, 1.0);
}`;

// the picture: V through the palette, with a soft relief from its slope
const SHOW = `${GEN_GLSL}
vec4 fx(vec2 uv){
  vec2 e = 1.0 / vec2(textureSize(u_state, 0));
  vec4 s = state(uv);
  float v = s.a < 0.5 ? 0.0 : s.g;
  vec2 g = vec2(state(uv + vec2(e.x, 0.0)).g - state(uv - vec2(e.x, 0.0)).g, state(uv + vec2(0.0, e.y)).g - state(uv - vec2(0.0, e.y)).g) * 0.5;
  float t = smoothstep(0.04, 0.42, v);
  vec3 col = gPal(t);
  if (p_treble > 0.0) { vec3 h = rgb2hsv(col); h.x = fract(h.x + p_treble * 0.08 * sin(u_time * 3.0 + t * 6.0)); col = hsv2rgb(h); }
  float light = dot(normalize(vec3(-g * 40.0, 1.0)), normalize(vec3(-0.5, 0.6, 0.65)));
  col *= mix(1.0, 0.55 + 0.6 * light, p_relief);
  col += p_colorC * pow(max(light, 0.0), 24.0) * 0.35 * p_relief * t;
  col *= 1.0 + p_level * 0.6;
  return vec4(gBlend(src(uv).rgb, col), 1.0);
}`;

export const reactionDiffusion = defineVideoFilter({
  type: "reaction-diffusion",
  label: "Reaction-diffusion",
  group: "generative",
  desc: "Gray-Scott patterns that grow and move: coral, dividing cells, mazes, spots; seeded by drops or the picture.",
  animated: true,
  state: { scale: 0.5 },
  defaults: {
    preset: "coral", seed: "noise", speed: 1, inject: 0.3, relief: 0.5,
    blend: "replace", opacity: 1, colorA: "#061a22", colorB: "#e8705a", colorC: "#fff1dc", ...REACT_DEFAULTS,
  },
  params: {
    preset: { kind: "choice", options: NAMES, labels: ["Coral", "Mitosis", "Maze", "Spots"], label: "Pattern" },
    seed: { kind: "choice", options: ["noise", "input"], labels: ["Drops", "Bright parts of the input"], label: "Seeds" },
    speed: { min: 0.2, max: 1, step: 0.01, label: "Speed" },
    inject: { min: 0, max: 1, step: 0.01, label: "Seeding" },
    relief: { min: 0, max: 1, step: 0.01, label: "Relief" },
    ...blendParams, ...paletteParams, ...reactParams,
  },
  identity: (p) => !p.opacity,
  passes: [
    ...Array.from({ length: STEPS }, () => ({ glsl: STEP, target: "state" as const })),
    { glsl: SHOW },
  ],
});
