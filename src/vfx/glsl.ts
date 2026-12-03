// Shader source for a filter pass: header (version, precision, the renderer's uniforms), the shared helpers, the
// param uniforms, the filter's own code and a main() that mixes the result with the input (dry / wet). Pure strings:
// the renderer compiles them; tests read them.
import { uniformType, type VideoFilterDef } from "./filter.ts";

/** The vertex shader every pass shares (one triangle over the frame). */
export const VERTEX = `#version 300 es
in vec2 a_pos;
out vec2 v_uv;
void main(){ v_uv = a_pos * 0.5 + 0.5; gl_Position = vec4(a_pos, 0.0, 1.0); }`;

/** Helpers any filter may call. @tr Her süzgecin çağırabildiği yardımcılar. */
export const PRELUDE = `
#define PI 3.14159265
#define TAU 6.2831853
float luma(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float hash1(float n){ return fract(sin(n) * 43758.5453); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ v += a * vnoise(p); p *= 2.02; a *= 0.5; } return v; }
vec3 rgb2hsv(vec3 c){ vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0); vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r)); float d = q.x - min(q.w, q.y); float e = 1.0e-10;
  return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x); }
vec3 hsv2rgb(vec3 c){ vec3 p = abs(fract(c.xxx + vec3(1.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0); return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y); }
vec3 screen(vec3 a, vec3 b){ return 1.0 - (1.0 - a) * (1.0 - b); }
vec3 overlay(vec3 a, vec3 b){ return mix(2.0 * a * b, 1.0 - 2.0 * (1.0 - a) * (1.0 - b), step(0.5, a)); }
vec3 softlight(vec3 a, vec3 b){ return mix(2.0 * a * b + a * a * (1.0 - 2.0 * b), sqrt(a) * (2.0 * b - 1.0) + 2.0 * a * (1.0 - b), step(0.5, b)); }
vec2 rot(vec2 p, float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c) * p; }
float sdBox(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
vec2 aspect(){ return vec2(u_res.x / u_res.y, 1.0); }
`;

/** Local filters: how much of the result shows at uv (1 everywhere without a mask). */
const MASK = `float maskAt(vec2 uv){
  if (u_mshape < 0.5) return 1.0;
  float m;
  if (u_mshape > 3.5) m = texture(u_mtex, uv).r;
  else {
    vec2 p = rot((uv - u_mcenter) * aspect(), -u_mangle), hs = max(u_msize * 0.5 * aspect(), vec2(1e-4));
    float f = u_mfeather * 0.5;
    if (u_mshape < 1.5) m = 1.0 - smoothstep(-f, f, sdBox(p, hs));
    else if (u_mshape < 2.5) m = 1.0 - smoothstep(-f, f, (length(p / hs) - 1.0) * min(hs.x, hs.y));
    else m = smoothstep(-f, f, p.x);
  }
  return mix(m, 1.0 - m, u_minvert);
}`;

/** Is a pass the last one of its filter? Then main() mixes with the filter's input. */
export interface PassSource { fragment: string; uniforms: string[]; textures: string[]; history: number; feedback: boolean }

/** Build the fragment shader of pass `index` of a filter. @tr Bir süzgecin `index` geçişinin parça gölgelendiricisi. */
export function fragmentFor(def: VideoFilterDef, index = 0): PassSource {
  const passes = def.passes ?? [{ glsl: def.glsl ?? "vec4 fx(vec2 uv){ return src(uv); }" }];
  const last = index === passes.length - 1 && passes[index]!.target !== "state";
  const lines: string[] = [], uniforms: string[] = [];
  for (const [k, spec] of Object.entries(def.params ?? {})) {
    const ty = uniformType(spec as never, (def.defaults as Record<string, unknown>)[k]);
    if (ty) { lines.push(`uniform ${ty} p_${k};`); uniforms.push(`p_${k}`); }
  }
  for (const [k, v] of Object.entries(def.defaults as Record<string, unknown>)) {
    if (def.params?.[k as never] || uniforms.includes(`p_${k}`)) continue;
    if (typeof v === "number" || typeof v === "boolean") { lines.push(`uniform float p_${k};`); uniforms.push(`p_${k}`); }
  }
  const textures = Object.keys(def.textures ?? {});
  for (const t of textures) lines.push(`uniform sampler2D t_${t};`);
  const history = Math.min(4, def.history ?? 0);
  for (let i = 0; i < history; i++) lines.push(`uniform sampler2D u_hist${i};`);
  const histFn = history
    ? `vec4 hist(int i, vec2 uv){ ${Array.from({ length: history }, (_, i) => `if (i == ${i}) return texture(u_hist${i}, uv);`).join(" ")} return texture(u_orig, uv); }`
    : "";
  const fragment = `#version 300 es
precision highp float;
uniform sampler2D u_src;
uniform sampler2D u_orig;
uniform sampler2D u_back;
uniform sampler2D u_state;
uniform vec2 u_res;
uniform float u_time;
uniform float u_frame;
uniform float u_mix;
uniform float u_safe;
uniform float u_mshape;
uniform vec2 u_mcenter;
uniform vec2 u_msize;
uniform float u_mangle;
uniform float u_mfeather;
uniform float u_minvert;
uniform sampler2D u_mtex;
in vec2 v_uv;
out vec4 o_color;
vec4 src(vec2 uv){ return texture(u_src, uv); }
vec4 orig(vec2 uv){ return texture(u_orig, uv); }
vec4 back(vec2 uv){ return texture(u_back, uv); }
vec4 state(vec2 uv){ return texture(u_state, uv); }
${PRELUDE}
${lines.join("\n")}
${def.uniforms?.decl ?? ""}
${histFn}
${passes[index]!.glsl}
${last ? MASK : ""}
void main(){ vec4 r = fx(v_uv); ${last ? "o_color = mix(texture(u_orig, v_uv), r, u_mix * maskAt(v_uv));" : "o_color = r;"} }`;
  return { fragment, uniforms, textures, history, feedback: !!def.feedback };
}

/** A shader compile error: its line inside the filter's own code (null when outside it) and the message. @tr Bir gölgelendirici derleme hatası. */
export interface ShaderError { line: number | null; message: string }
/** Errors from a GLSL info log, with lines counted inside the filter's own code. @tr GLSL günlüğünden hatalar. */
export function parseShaderLog(log: string, fragment: string, userCode: string): ShaderError[] {
  const offset = fragment.indexOf(userCode) < 0 ? 0 : fragment.slice(0, fragment.indexOf(userCode)).split("\n").length - 1;
  const out: ShaderError[] = [];
  for (const raw of log.split("\n")) {
    const m = /^(?:ERROR|WARNING):\s*\d+:(\d+):\s*(.*)$/.exec(raw.trim());
    if (m) out.push({ line: Math.max(1, Number(m[1]) - offset), message: m[2]!.trim() });
    else if (raw.trim()) out.push({ line: null, message: raw.trim() });
  }
  return out;
}
