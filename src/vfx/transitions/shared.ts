// Transitions: video filters whose input `src(uv)` is the outgoing clip and whose texture `t_to` is the incoming one
// (a named renderer input, "next" by default). `progress` 0 → 1 is keyframed by the timeline: at 0 the result is the
// input exactly, at 1 exactly the incoming clip; in between the transition's own `trans(uv, t)` runs with t eased.
// A transition's glsl defines `vec4 trans(vec2 uv, float t)` and may call `to(uv)`, `mirror(uv)` and `ease(x)`.
import { defineVideoFilter, type FilterContext, type VideoFilter, type VideoFilterDef, type VideoParam } from "../filter.ts";

/** Easing curves applied to progress (in GLSL). @tr İlerlemeye uygulanan yumuşatma eğrileri (GLSL'de). */
export const EASES = ["linear", "smooth", "expo", "back"] as const;
export type Ease = (typeof EASES)[number];

/** Params every transition has. @tr Her geçişin parametreleri. */
export interface TransitionParams { progress: number; to: string; ease: Ease }

/** GLSL helpers of every transition (after `uniform sampler2D t_to;`). */
export const TRANSITION_DECL = `
vec4 to(vec2 uv){ return texture(t_to, uv); }
vec2 mirror(vec2 q){ return 1.0 - abs(1.0 - mod(abs(q), 2.0)); }
float ease(float x){
  if (p_ease < 0.5) return x;
  if (p_ease < 1.5) return x * x * x * (x * (x * 6.0 - 15.0) + 10.0);
  if (p_ease < 2.5) return x < 0.5 ? 0.5 * exp2(20.0 * x - 10.0) : 1.0 - 0.5 * exp2(10.0 - 20.0 * x);
  float c = 2.5949095;
  return x < 0.5 ? 0.5 * (4.0 * x * x * ((c + 1.0) * 2.0 * x - c))
                 : 0.5 * ((2.0 * x - 2.0) * (2.0 * x - 2.0) * ((c + 1.0) * (2.0 * x - 2.0) + c) + 2.0);
}
`;

/** The fx() wrapping a transition: exact ends, eased middle. */
export const TRANSITION_FX = `
vec4 fx(vec2 uv){
  float x = clamp(p_progress, 0.0, 1.0);
  if (x <= 0.0) return src(uv);
  if (x >= 1.0) return to(uv);
  return vec4(trans(uv, ease(x)).rgb, 1.0);
}`;

export interface TransitionSpec<P extends object> {
  type: string;
  label: string;
  desc: string;
  /** The transition's own defaults (may set `ease`, `progress`). */
  defaults: P & Partial<TransitionParams>;
  params: { readonly [K in keyof P]?: VideoParam };
  /** Defines `vec4 trans(vec2 uv, float t)` (t: eased progress, may overshoot with "back"). */
  glsl: string;
  /** Extra uniforms (declared before the transition's code). */
  uniforms?: { decl: string; set(p: P & TransitionParams, ctx: FilterContext): Record<string, number | readonly number[]> } | undefined;
  animated?: boolean | undefined;
  flashes?: boolean | undefined;
  soften?: ((p: P & TransitionParams, s: number) => P & TransitionParams) | undefined;
}

/** Define a transition (adds progress, to, ease, group and the incoming texture). @tr Bir geçiş tanımla. */
export function defineTransition<P extends object>(spec: TransitionSpec<P>): ((params?: Partial<P & TransitionParams>, o?: Omit<VideoFilter, "type" | "params">) => VideoFilter<P & TransitionParams>) & { def: VideoFilterDef<P & TransitionParams> } {
  type Q = P & TransitionParams;
  const defaults = { progress: 0.5, to: "next", ease: "smooth", ...spec.defaults } as Q;
  const params = {
    progress: { min: 0, max: 1, step: 0.001 },
    to: { kind: "data", label: "Incoming input" },
    ease: { kind: "choice", options: EASES },
    ...spec.params,
  } as { readonly [K in keyof Q]?: VideoParam };
  const extra = spec.uniforms;
  return defineVideoFilter<Q>({
    type: spec.type,
    label: spec.label,
    group: "transition",
    desc: spec.desc,
    defaults,
    params,
    uniforms: { decl: TRANSITION_DECL + (extra?.decl ?? ""), set: (p, ctx) => (extra ? extra.set(p, ctx) : {}) },
    textures: { to: (p, ctx) => ctx.input(p.to) },
    glsl: spec.glsl + TRANSITION_FX,
    animated: spec.animated,
    flashes: spec.flashes,
    soften: spec.soften,
  });
}
