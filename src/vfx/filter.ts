// Video filters: each one a GLSL fragment function run per frame on the GPU (march/vfx). A filter value is plain JSON
// ({ type, params, on?, mix? }) like an image op, so a chain can be saved, shared, reordered and keyframed; the
// implementation is found by type (registered when its module is imported: march/vfx/filters/<name>).
//   import { vhs } from "march/vfx/filters/vhs";     vhs({ tracking: 0.4 }) → { type: "vhs", params: { … } }
// A definition's `glsl` defines `vec4 fx(vec2 uv)`; it reads its input with `src(uv)` and its params as `p_<name>`
// uniforms (declared for it). Helpers every filter may call are in PRELUDE (luma, hsv, noise, hash, blend…).
import type { MaybeFn } from "../core/util.ts";

/** Numeric slider. @tr Sayısal kaydırıcı. */
export interface NumberParam { kind?: "number" | undefined; min: number; max: number; step?: number | undefined; centered?: boolean | undefined; unit?: string | undefined; label?: string | undefined }
/** One of a few named values (a float index in GLSL). @tr Birkaç adlı değerden biri (GLSL'de kayan sayı sırası). */
export interface ChoiceParam { kind: "choice"; options: readonly string[]; labels?: readonly string[] | undefined; label?: string | undefined }
/** On / off (1.0 / 0.0 in GLSL). @tr Açık / kapalı (GLSL'de 1.0 / 0.0). */
export interface BoolParam { kind: "bool"; label?: string | undefined }
/** A colour "#rrggbb" (vec3 0–1 in GLSL). @tr Bir renk "#rrggbb" (GLSL'de 0–1 vec3). */
export interface ColorParam { kind: "color"; label?: string | undefined }
/** A point [x, y] in 0–1 of the frame (vec2; y down like the screen). @tr Karede 0–1 bir nokta [x, y] (vec2; y ekran gibi aşağı). */
export interface PointParam { kind: "point"; label?: string | undefined }
/** Not a uniform: text, an image or media read by `textures` / `draw`. @tr Uniform değil: `textures` / `draw` okur (metin, görsel, medya). */
export interface DataParam { kind: "text" | "media" | "data"; label?: string | undefined }
export type VideoParam = NumberParam | ChoiceParam | BoolParam | ColorParam | PointParam | DataParam;

/** Filter families (the picker groups by them). @tr Süzgeç aileleri (seçici bunlara göre gruplar). */
export type VideoGroup = "color" | "look" | "time" | "composite" | "transition" | "retro" | "cinematic" | "weather" | "artistic"
  | "generative" | "camera" | "analysis" | "custom" | (string & {});

/** A texture source a filter can read: a frame, an image, a canvas (or null: not ready). @tr Süzgecin okuyabildiği doku kaynağı. */
export type TexSource = TexImageSource | null;

/** What a definition sees while it runs (per frame). @tr Bir tanımın çalışırken gördüğü (kare başına). */
export interface FilterContext {
  /** Effect time in seconds (the media time when keyframed, else the motion clock). */
  time: number;
  /** Frames drawn since start. */
  frame: number;
  /** Render size in px. */
  width: number;
  height: number;
  /** Named extra inputs of the renderer (a second clip, a camera, a logo…). */
  input(name: string): TexSource;
  /** Reduced motion / photosensitivity: 1 = full strength, lower = softened (flashes, shakes). */
  safe: number;
}

/** One pass of a multi-pass filter. @tr Çok geçişli bir süzgecin bir geçişi. */
export interface FilterPass {
  /** Defines `vec4 fx(vec2 uv)`; `src()` is the previous pass, `orig()` the filter's input. */
  glsl: string;
  /** Size of this pass against the frame (0.5: half resolution, for blurs). Default 1. */
  scale?: number | undefined;
  /** "state": the pass writes the filter's state (see `state`) instead of the picture; `state(uv)` reads the latest. */
  target?: "state" | undefined;
}

/** A video filter's implementation. @tr Bir video süzgecinin uygulaması. */
export interface VideoFilterDef<P extends object = Record<string, unknown>> {
  type: string;
  /** English name (shown through t``). */
  label: string;
  group: VideoGroup;
  /** Default parameters (the neutral setting where there is one). */
  defaults: P;
  /** How each param is edited (sliders, choices, colours…); numeric ones become `p_<name>` uniforms. */
  params?: { readonly [K in keyof P]?: VideoParam } | undefined;
  /** Does this setting change nothing (skipped)? */
  identity?: ((p: P) => boolean) | undefined;
  /** Defines `vec4 fx(vec2 uv)` (single pass). */
  glsl?: string | undefined;
  /** Several passes instead of `glsl` (blurs, bloom): each reads the previous one. */
  passes?: readonly FilterPass[] | undefined;
  /** Extra uniform declarations (`uniform vec3 u_pal[4];`) and their values per frame. */
  uniforms?: NoInfer<{ decl: string; set(p: P, ctx: FilterContext): Record<string, number | readonly number[]> }> | undefined;
  /** Textures `t_<name>` (sampler2D) it reads: a logo, a caption canvas, a LUT strip, a second clip. */
  textures?: NoInfer<{ readonly [name: string]: (p: P, ctx: FilterContext) => TexSource }> | undefined;
  /** Reads its own previous output as `back(uv)` (echo, trails, feedback). */
  feedback?: boolean | undefined;
  /** A persistent state buffer (half float where the GPU allows) at `scale` of the frame: simulations (reaction-diffusion,
   * particles, flow density) read it with `state(uv)` in every pass and write it from passes with `target: "state"`. */
  state?: { scale?: number | undefined } | undefined;
  /** Previous input frames it reads as `hist(i, uv)`, i < history (motion blur, frame blending, datamosh). */
  history?: number | undefined;
  /** Changes over time on its own (redrawn every frame even on a still picture). */
  animated?: boolean | undefined;
  /** Can flash (strobe, flicker, flash, glitch): watched by the photosensitivity guard, softened under reduced motion. */
  flashes?: boolean | undefined;
  /** Params under reduced motion or the photosensitivity guard (s = 0…1 strength left). */
  soften?: ((p: P, s: number) => P) | undefined;
  /** Short English description (picker tooltip, docs). */
  desc?: string | undefined;
}

/** One step of a filter chain: plain JSON. @tr Süzgeç zincirinin bir adımı: düz JSON. */
export interface VideoFilter<P extends object = Record<string, unknown>> {
  type: string;
  params: P;
  /** Stable id within a chain. */
  id?: string | undefined;
  /** false: kept, skipped. */
  on?: boolean | undefined;
  /** Strength 0–1 blended with its input (dry / wet). Default 1. */
  mix?: number | undefined;
  /** Limit the filter to a region (a local filter): a shape, a gradient or a mask input. */
  mask?: FilterMask | undefined;
}

/** Where a local filter applies. @tr Yerel bir süzgecin uygulandığı yer. */
export interface FilterMask {
  /** rect / ellipse: inside the shape · linear: a graduated half (along `angle`) · texture: a named input's red channel. */
  shape: "rect" | "ellipse" | "linear" | "texture";
  /** Centre [x, y] in 0–1, y down (default [0.5, 0.5]). */
  center?: readonly [number, number] | undefined;
  /** Width and height in 0–1 of the frame (default [0.5, 0.5]). */
  size?: readonly [number, number] | undefined;
  /** Rotation in degrees. */
  angle?: number | undefined;
  /** Soft edge in 0–1 of the frame height (default 0.05). */
  feather?: number | undefined;
  /** Apply outside instead. */
  invert?: boolean | undefined;
  /** shape "texture": the renderer input holding the mask (white = apply). */
  input?: string | undefined;
}
const SHAPES = { rect: 1, ellipse: 2, linear: 3, texture: 4 } as const;
/** A mask's uniforms (shape 0 = none). @tr Bir maskenin uniform değerleri. */
export function maskUniforms(m: FilterMask | undefined): [string, number | number[]][] {
  if (!m) return [["u_mshape", 0]];
  const c = m.center ?? [0.5, 0.5], s = m.size ?? [0.5, 0.5];
  return [["u_mshape", SHAPES[m.shape] ?? 0], ["u_mcenter", [c[0], 1 - c[1]]], ["u_msize", [s[0], s[1]]], ["u_mangle", ((m.angle ?? 0) * Math.PI) / 180],
    ["u_mfeather", Math.max(0.0005, m.feather ?? 0.05)], ["u_minvert", m.invert ? 1 : 0]];
}

const registry = new Map<string, VideoFilterDef>();
const loaders = new Map<string, () => Promise<unknown>>();
const listeners = new Set<(type: string) => void>();

/** Register a filter (its module does this when imported); returns a maker `name(params?)` for values. @tr Bir süzgeç kaydet; değer yapan bir işlev döndürür. */
export function defineVideoFilter<P extends object>(def: VideoFilterDef<P>): ((params?: Partial<P>, o?: Omit<VideoFilter, "type" | "params">) => VideoFilter<P>) & { def: VideoFilterDef<P> } {
  registry.set(def.type, def as unknown as VideoFilterDef);
  for (const fn of listeners) fn(def.type);
  const make = (params?: Partial<P>, o?: Omit<VideoFilter, "type" | "params">): VideoFilter<P> => ({ ...o, type: def.type, params: { ...def.defaults, ...params } as P });
  return Object.assign(make, { def });
}
/** The registered implementation of a type. @tr Bir türün kayıtlı uygulaması. */
export const videoFilterDef = (type: string): VideoFilterDef | undefined => registry.get(type);
/** Every registered filter type. @tr Kayıtlı her süzgeç türü. */
export const videoFilterTypes = (): string[] => [...registry.keys()];
/** Called when a type is registered (a renderer waiting for a lazily loaded filter redraws). @tr Bir tür kaydedilince çağrılır. */
export function onVideoFilter(fn: (type: string) => void): () => void { listeners.add(fn); return () => { listeners.delete(fn); }; }
/** Tell the engine how to load a type it meets in saved JSON. @tr Kayıtlı JSON'da rastlanan bir türün nasıl yükleneceği. */
export function videoFilterLoader(type: string, load: () => Promise<unknown>): void { loaders.set(type, load); }
/** Load every implementation a chain needs. @tr Bir zincirin gerektirdiği her uygulamayı yükle. */
export async function ensureVideoFilters(list: readonly VideoFilter[]): Promise<void> {
  await Promise.all(list.filter((f) => !registry.has(f.type) && loaders.has(f.type)).map((f) => loaders.get(f.type)!()));
}

/** Is this step a no-op as set (off, mix 0, unknown, identity)? @tr Bu adım böyle ayarlıyken etkisiz mi? */
export function inertFilter(f: VideoFilter, def = registry.get(f.type)): boolean {
  if (f.on === false || f.mix === 0 || !def) return true;
  return def.identity ? def.identity({ ...def.defaults, ...f.params } as never) : false;
}

/** "#rrggbb" / "#rgb" → [r, g, b] 0–1. @tr Renk metni → 0–1 [r, g, b]. */
export function hexRgb(c: unknown): [number, number, number] {
  let s = typeof c === "string" ? c.trim().replace(/^#/, "") : "";
  if (s.length === 3) s = s.split("").map((x) => x + x).join("");
  const n = /^[0-9a-f]{6}$/i.test(s) ? parseInt(s, 16) : 0xffffff;
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** GLSL type of a param's uniform (null: not a uniform). @tr Bir parametrenin uniform türü. */
export function uniformType(spec: VideoParam | undefined, value: unknown): "float" | "vec2" | "vec3" | null {
  const k = spec?.kind;
  if (k === "text" || k === "media" || k === "data") return null;
  if (k === "color") return "vec3";
  if (k === "point") return "vec2";
  if (k === "choice" || k === "bool" || typeof value === "number" || typeof value === "boolean") return "float";
  return null;
}

/** A param's uniform value (choice → index, bool → 0/1, colour → rgb, point → [x, 1 − y]). @tr Bir parametrenin uniform değeri. */
export function uniformValue(spec: VideoParam | undefined, value: unknown): number | number[] {
  const k = spec?.kind;
  if (k === "color") return hexRgb(value);
  if (k === "point") { const p = Array.isArray(value) ? value : [0.5, 0.5]; return [Number(p[0]) || 0, 1 - (Number(p[1]) || 0)]; }
  if (k === "choice") return Math.max(0, (spec as ChoiceParam).options.indexOf(String(value)));
  if (typeof value === "boolean") return value ? 1 : 0;
  return Number(value) || 0;
}

/** A value that may change with time (keyframed params): the value, or a function of the time in seconds. @tr Zamanla değişebilen bir değer. */
export type Animated<T> = T | ((time: number) => T);
/** Resolve a value that may change with time (keyframed params) at a time in seconds. @tr Zamanla değişebilen bir değeri bir anda çöz. */
export const at = <T>(v: Animated<T>, time: number): T => (typeof v === "function" ? (v as (t: number) => T)(time) : v);

/** A chain as given to the renderer: a list, or an accessor of one. @tr Oluşturucuya verilen zincir. */
export type FilterList = MaybeFn<readonly VideoFilter[]>;
