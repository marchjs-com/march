// Keyframe evaluation (march/video/pro/motion/keys): linear, hold and bezier temporal ease (speed + influence per key
// side, as in professional graph editors), spatial bezier paths for position-like props, loopIn/loopOut, velocity,
// value and speed graphs, easy-ease presets and pure key editing. Expressions run through a registered engine.
//
// Pseudocode (semantic-map vocabulary):
//   READ prop keys|expr|loopIn|loopOut
//   DERIVE segment (key before/after t) → progress (cubic ease from speed/influence) → value (lerp or spatial arc)
//   DERIVE loop (cycle|pingpong|offset|continue) outside the keys
//   DERIVE expression value (engine hook; falls back to the key value on error)
//   EMIT new prop (setKey / removeKey / moveKeys, pure)
import type { Ease, Key, Loop, LoopType, Prop, PropValue } from "./comp.ts";

// ---- expression engine hook -------------------------------------------------------------------------------------
export interface ExprCompiled { ok: boolean; fn?: ((ctx: any) => unknown) | undefined; error?: string | undefined }
export interface ExprEngine { compile(src: string): ExprCompiled }
let engine: ExprEngine | undefined;
const compiled = new Map<string, ((ctx: any) => unknown) | null>();

/** Registers the expression engine (e.g. `setExpressionEngine(await import("./expr.ts"))`); undefined removes it. */
export const setExpressionEngine = (e: ExprEngine | undefined): void => { engine = e; compiled.clear(); };

const exprFn = (src: string): ((ctx: any) => unknown) | null => {
  let f = compiled.get(src);
  if (f === undefined) {
    let r: ExprCompiled | undefined;
    try { r = engine?.compile(src); } catch { r = undefined; }
    f = r?.ok && r.fn ? r.fn : null;
    if (compiled.size > 500) compiled.clear();
    compiled.set(src, f);
  }
  return f;
};

// ---- vector helpers ---------------------------------------------------------------------------------------------
const mix = <T>(a: T, b: T, p: number): T =>
  (typeof a === "number" ? a + ((b as number) - a) * p
  : Array.isArray(a) ? a.map((x: number, i) => x + (((b as number[])[i] ?? x) - x) * p)
  : p < 1 ? a : b) as T;
const add = <T>(a: T, b: T, k: number): T =>
  (typeof a === "number" ? a + (b as number) * k
  : Array.isArray(a) ? a.map((x: number, i) => x + ((b as number[])[i] ?? 0) * k)
  : a) as T;
const sub = <T>(a: T, b: T): T => add(a, b, -1);
const len = (v: number[]): number => Math.hypot(...v);
const nonZero = (v: number[] | undefined): boolean => !!v && v.some((x) => x !== 0);

// ---- cubic ease -------------------------------------------------------------------------------------------------
const bz = (a: number, b: number, s: number): number => 3 * (1 - s) * (1 - s) * s * a + 3 * (1 - s) * s * s * b + s * s * s;
const dbz = (a: number, b: number, s: number): number => 3 * (1 - s) * (1 - s) * a + 6 * (1 - s) * s * (b - a) + 3 * s * s * (1 - b);

/** Normalized cubic bezier (0,0)-(x1,y1)-(x2,y2)-(1,1): the progress at time fraction u. */
export const cubicEase = (x1: number, y1: number, x2: number, y2: number, u: number): number => {
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  let s = u;
  for (let i = 0; i < 8; i++) {
    const e = bz(x1, x2, s) - u, d = dbz(x1, x2, s);
    if (Math.abs(e) < 1e-9) return bz(y1, y2, s);
    if (Math.abs(d) < 1e-9) break;
    s -= e / d;
  }
  if (!(s >= 0 && s <= 1) || Math.abs(bz(x1, x2, s) - u) > 1e-7) {
    let lo = 0, hi = 1;
    for (let i = 0; i < 50; i++) { s = (lo + hi) / 2; if (bz(x1, x2, s) < u) lo = s; else hi = s; }
  }
  return bz(y1, y2, s);
};

const outOf = (k: Key<unknown>) => k.out ?? k.interp ?? "linear";
const inOf = (k: Key<unknown>) => k.in ?? k.interp ?? "linear";
const DEFAULT_EASE: Ease = { speed: 0, influence: 1 / 3 };

/** Control points of the segment's ease curve; `delta` is the value change (signed 1D, path length otherwise). */
export const segmentCurve = (k0: Key<unknown>, k1: Key<unknown>, delta: number): [number, number, number, number] => {
  const d = k1.t - k0.t;
  let x1 = 1 / 3, y1 = 1 / 3, x2 = 2 / 3, y2 = 2 / 3;
  if (outOf(k0) === "bezier") {
    const e = k0.easeOut ?? DEFAULT_EASE;
    x1 = Math.min(1, Math.max(0.01, e.influence));
    y1 = delta ? (e.speed * x1 * d) / delta : 0;
  }
  if (inOf(k1) === "bezier") {
    const e = k1.easeIn ?? DEFAULT_EASE;
    const inf = Math.min(1, Math.max(0.01, e.influence));
    x2 = 1 - inf;
    y2 = delta ? 1 - (e.speed * inf * d) / delta : 1;
  }
  return [x1, y1, x2, y2];
};

// ---- spatial bezier ---------------------------------------------------------------------------------------------
const ARC_N = 48;
const arcCache = new WeakMap<object, { k1: object; pts: number[][]; lens: Float64Array }>();
const cubicPt = (p0: number[], p1: number[], p2: number[], p3: number[], s: number): number[] =>
  p0.map((a, i) => {
    const m = 1 - s;
    return m * m * m * a + 3 * m * m * s * (p1[i] ?? 0) + 3 * m * s * s * (p2[i] ?? 0) + s * s * s * (p3[i] ?? 0);
  });

const spatial = (k0: Key<number[]>, k1: Key<number[]>) => {
  let c = arcCache.get(k0);
  if (!c || c.k1 !== k1) {
    const p1 = add(k0.v, k0.outTan ?? [], 1), p2 = add(k1.v, k1.inTan ?? [], 1);
    const pts: number[][] = [], lens = new Float64Array(ARC_N + 1);
    for (let i = 0; i <= ARC_N; i++) {
      pts.push(cubicPt(k0.v, p1, p2, k1.v, i / ARC_N));
      if (i) lens[i] = lens[i - 1]! + len(sub(pts[i]!, pts[i - 1]!));
    }
    c = { k1, pts, lens };
    arcCache.set(k0, c);
  }
  return c;
};
const atLength = (c: { pts: number[][]; lens: Float64Array }, L: number): number[] => {
  const { pts, lens } = c;
  let i = 1;
  while (i < ARC_N && lens[i]! < L) i++;
  const a = lens[i - 1]!, b = lens[i]!;
  return mix(pts[i - 1]!, pts[i]!, b > a ? (L - a) / (b - a) : 0);
};

// ---- evaluation -------------------------------------------------------------------------------------------------
const segValue = <T>(k0: Key<T>, k1: Key<T>, t: number): T => {
  if (outOf(k0) === "hold" || typeof k0.v === "string") return k0.v;
  const u = (t - k0.t) / (k1.t - k0.t || 1);
  const linear = outOf(k0) === "linear" && inOf(k1) === "linear";
  if (Array.isArray(k0.v) && (nonZero(k0.outTan) || nonZero(k1.inTan))) {
    const c = spatial(k0 as Key<number[]>, k1 as Key<number[]>);
    const total = c.lens[ARC_N]!;
    const p = linear ? u : cubicEase(...segmentCurve(k0, k1, total), u);
    return atLength(c, p * total) as T;
  }
  if (linear) return mix(k0.v, k1.v, u);
  const delta = typeof k0.v === "number" ? (k1.v as number) - k0.v : len(sub(k1.v as number[], k0.v as number[]));
  return mix(k0.v, k1.v, cubicEase(...segmentCurve(k0, k1, delta), u));
};

const keyedValue = <T>(keys: readonly Key<T>[], t: number): T => {
  const n = keys.length;
  const first = keys[0]!, last = keys[n - 1]!;
  if (n === 1 || t <= first.t) return first.v;
  if (t >= last.t) return last.v;
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (keys[m]!.t <= t) lo = m; else hi = m; }
  return segValue(keys[lo]!, keys[hi]!, t);
};

const loopValue = <T>(keys: readonly Key<T>[], t: number, type: LoopType, count: number, out: boolean): T => {
  const n = keys.length;
  const a = out ? (count > 0 ? Math.max(0, n - 1 - count) : 0) : 0;
  const b = out ? n - 1 : (count > 0 ? Math.min(n - 1, count) : n - 1);
  const ka = keys[a]!, kb = keys[b]!;
  const dur = kb.t - ka.t;
  if (type === "continue") {
    const h = 1e-3;
    if (out) return add(kb.v, sub(keyedValue(keys, kb.t), keyedValue(keys, kb.t - h)), (t - kb.t) / h);
    return add(ka.v, sub(keyedValue(keys, ka.t + h), keyedValue(keys, ka.t)), (t - ka.t) / h);
  }
  if (dur <= 0) return out ? kb.v : ka.v;
  const elapsed = out ? t - kb.t : ka.t - t;
  const cycles = Math.floor(elapsed / dur), r = elapsed - cycles * dur;
  const odd = (cycles + 1) % 2 === 1;
  if (type === "pingpong") return keyedValue(keys, out === odd ? kb.t - r : ka.t + r);
  const v = keyedValue(keys, out ? ka.t + r : kb.t - r);
  return type === "offset" ? add(v, sub(kb.v, ka.v), out ? cycles + 1 : -(cycles + 1)) : v;
};

/** The prop's value at layer time `t` without the expression (keys, holds, eases, loops). */
export const keyValueAt = <T>(p: Prop<T>, t: number): T => {
  if (!("keys" in p)) return p.value;
  const ks = p.keys;
  if (!ks.length) return 0 as T;
  const last = ks[ks.length - 1]!, first = ks[0]!;
  if (p.loopOut && t > last.t && ks.length > 1) return loopValue(ks, t, p.loopOut.type, p.loopOut.count ?? 0, true);
  if (p.loopIn && t < first.t && ks.length > 1) return loopValue(ks, t, p.loopIn.type, p.loopIn.count ?? 0, false);
  return keyedValue(ks, t);
};

/** loopOut as a built-in function: the keys repeated after the last key. */
export const loopOut = <T>(p: Prop<T>, t: number, type: LoopType = "cycle", count = 0): T =>
  "keys" in p && p.keys.length > 1 && t > p.keys[p.keys.length - 1]!.t ? loopValue(p.keys, t, type, count, true) : keyValueAt(p, t);
/** loopIn as a built-in function: the keys repeated before the first key. */
export const loopIn = <T>(p: Prop<T>, t: number, type: LoopType = "cycle", count = 0): T =>
  "keys" in p && p.keys.length > 1 && t < p.keys[0]!.t ? loopValue(p.keys, t, type, count, false) : keyValueAt(p, t);

const sameKind = (a: unknown, b: unknown): boolean =>
  typeof a === "number" ? typeof b === "number" && Number.isFinite(b)
  : Array.isArray(a) ? Array.isArray(b) && b.every((x) => typeof x === "number" && Number.isFinite(x))
  : typeof b === typeof a;

/**
 * The prop's value at layer time `t`. With an `expr` and a registered engine the expression gets
 * `{ ...ctx, time, value, valueAtTime, loopOut, loopIn }`; a failing or ill-typed result falls back to the key value.
 */
export const valueAt = <T>(p: Prop<T>, t: number, ctx?: Record<string, unknown>): T => {
  const v = keyValueAt(p, t);
  if (!p.expr || !engine) return v;
  const f = exprFn(p.expr);
  if (!f) return v;
  try {
    const r = f({
      ...ctx, time: t, value: v,
      valueAtTime: (x: number) => keyValueAt(p, x),
      loopOut: (type?: LoopType, n?: number) => loopOut(p, t, type, n),
      loopIn: (type?: LoopType, n?: number) => loopIn(p, t, type, n),
    });
    return sameKind(v, r) ? (r as T) : v;
  } catch { return v; }
};

/** Rate of change per second at `t` (number, or one rate per dimension). */
export const velocityAt = <T extends PropValue>(p: Prop<T>, t: number, ctx?: Record<string, unknown>): number | number[] => {
  const h = 1e-3;
  const a = valueAt(p, t - h, ctx), b = valueAt(p, t + h, ctx);
  if (typeof a === "number") return ((b as number) - a) / (2 * h);
  if (Array.isArray(a)) return a.map((x, i) => (((b as number[])[i] ?? x) - x) / (2 * h));
  return 0;
};

/** Speed (magnitude of velocity) at `t`. */
export const speedAt = <T extends PropValue>(p: Prop<T>, t: number, ctx?: Record<string, unknown>): number => {
  const v = velocityAt(p, t, ctx);
  return typeof v === "number" ? Math.abs(v) : len(v);
};

/** Value graph: `samples` times in [t0, t1] and one value row per dimension. */
export const valueGraph = <T extends PropValue>(p: Prop<T>, t0: number, t1: number, samples = 100) => {
  const n = Math.max(2, samples | 0), t = new Float64Array(n);
  const first = keyValueAt(p, t0);
  const dims = typeof first === "number" ? 1 : Array.isArray(first) ? first.length : 0;
  const values = Array.from({ length: dims }, () => new Float64Array(n));
  for (let i = 0; i < n; i++) {
    const ti = (t[i] = t0 + ((t1 - t0) * i) / (n - 1));
    const v = valueAt(p, ti);
    if (typeof v === "number") values[0]![i] = v;
    else if (Array.isArray(v)) for (let d = 0; d < dims; d++) values[d]![i] = v[d] ?? 0;
  }
  return { t, values };
};

/** Speed graph: `samples` times in [t0, t1] and the speed at each. */
export const speedGraph = <T extends PropValue>(p: Prop<T>, t0: number, t1: number, samples = 100) => {
  const n = Math.max(2, samples | 0), t = new Float64Array(n), speed = new Float64Array(n);
  for (let i = 0; i < n; i++) speed[i] = speedAt(p, (t[i] = t0 + ((t1 - t0) * i) / (n - 1)));
  return { t, speed };
};

// ---- presets and pure editing -----------------------------------------------------------------------------------
const EASY: Ease = { speed: 0, influence: 1 / 3 };
/** Easy ease on both sides (speed 0, influence 33%). */
export const easyEase = <T>(k: Key<T>): Key<T> => ({ ...k, interp: "bezier", in: "bezier", out: "bezier", easeIn: EASY, easeOut: EASY });
/** Easy ease into the key (arriving side). */
export const easyEaseIn = <T>(k: Key<T>): Key<T> => ({ ...k, in: "bezier", easeIn: EASY });
/** Easy ease out of the key (leaving side). */
export const easyEaseOut = <T>(k: Key<T>): Key<T> => ({ ...k, out: "bezier", easeOut: EASY });

const sortKeys = <T>(ks: Key<T>[]): Key<T>[] => ks.sort((a, b) => a.t - b.t);
const EPS = 1e-9;

/** Adds or replaces the key at `t` (a static prop becomes keyed). */
export const setKey = <T>(p: Prop<T>, t: number, v: T, opts: Partial<Key<T>> = {}): Prop<T> => {
  const keys = "keys" in p ? p.keys.filter((k) => Math.abs(k.t - t) > EPS) : [];
  const old = "keys" in p ? p.keys.find((k) => Math.abs(k.t - t) <= EPS) : undefined;
  const base = "keys" in p ? p : { expr: p.expr };
  return { ...base, keys: sortKeys([...keys, { ...old, ...opts, t, v }]) } as Prop<T>;
};

/** Removes the key at `t`; removing the last key leaves its value static. */
export const removeKey = <T>(p: Prop<T>, t: number): Prop<T> => {
  if (!("keys" in p)) return p;
  const keys = p.keys.filter((k) => Math.abs(k.t - t) > EPS);
  if (keys.length) return { ...p, keys };
  const r: Prop<T> = { value: p.keys[0]?.v ?? keyValueAt(p, t) };
  if (p.expr) r.expr = p.expr;
  return r;
};

/** Moves the keys at `times` by `dt` (a moved key replaces an unmoved one it lands on). */
export const moveKeys = <T>(p: Prop<T>, times: readonly number[], dt: number): Prop<T> => {
  if (!("keys" in p)) return p;
  const hit = (k: Key<T>) => times.some((x) => Math.abs(x - k.t) <= EPS);
  const moved = p.keys.filter(hit).map((k) => ({ ...k, t: k.t + dt }));
  const rest = p.keys.filter((k) => !hit(k) && !moved.some((m) => Math.abs(m.t - k.t) <= EPS));
  return { ...p, keys: sortKeys([...rest, ...moved]) };
};

export type { Loop };
