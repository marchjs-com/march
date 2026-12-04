// Lottie (bodymovin ≥ 4.8 subset) import (march/video/pro/motion/lottie): JSON → our comp model (`ImportedComp`,
// mirrors comp.ts; the lead reconciles the two type sets). Precomps, solids, nulls, images, shape layers (groups,
// rect, ellipse, star, path, fill, stroke, gradient fill/stroke, trim, repeater, transform), basic text, parenting,
// in/out, masks, bezier and hold keys. Never fetches anything: images are references (data: URLs kept as text).
//
// Pseudocode (semantic-map vocabulary):
//   READ prop json (≤ 20 MB; own properties only; counts and depth limited)
//   DERIVE comp from root (frames → seconds; fps, size, markers)
//   DERIVE layers (kind, parent, in/out, transform, opacity, masks) → precomps resolved once, cycles rejected
//   DERIVE keys (s/e values, hold, bezier i/o → ease [influence, speed], to/ti → spatial)
//   DERIVE shapes (gr rc el sr sh fl st gf gs tm rp tr) | unknown → warnings
//   EMIT { ok, comp, comps, assets, warnings } | { ok:false, error }
//
// Units of the imported model: seconds; opacity 0..1; scale as a factor (1 = 100 %); rotation and skew in degrees;
// colors [r, g, b, a] 0..1; trim start/end 0..1 (offset in degrees). Ease: `[influence 0..1, speed in units/s]`,
// speed measured along |Δv| (vector length; 1 = normalized progress for paths and gradients).

// ---------------------------------------------------------------- model (mirrors comp.ts)

export type PathCommand = ["M", number, number] | ["C", number, number, number, number, number, number] | ["Z"];

export interface Ease {
  in?: [number, number] | undefined;
  out?: [number, number] | undefined;
}
export interface Key<T> {
  t: number;
  v: T;
  ease?: Ease | undefined;
  hold?: boolean | undefined;
  spatial?: { in: number[]; out: number[] } | undefined;
}
export type Prop<T> = { value: T; expr?: string | undefined } | { keys: Key<T>[]; expr?: string | undefined };

export type LayerKind = "solid" | "image" | "video" | "text" | "shape" | "null" | "camera" | "light" | "comp" | "adjustment";

export interface LayerTransform {
  anchor: Prop<number[]>;
  position: Prop<number[]>;
  scale: Prop<number[]>;
  rotation: Prop<number>;
}

/** Shape-group transform (also the repeater's); matrix = T(position)·R(rotation)·Skew·S(scale)·T(-anchor). */
export interface ShapeTransform extends LayerTransform {
  opacity: Prop<number>;
  /** Skew angle in degrees along `skewAxis` (degrees; 0 = the x axis, like SVG skewX). */
  skew: Prop<number>;
  skewAxis: Prop<number>;
}

export interface Gradient {
  type: "linear" | "radial";
  start: Prop<number[]>;
  end: Prop<number[]>;
  /** Number of color stops. */
  count: number;
  /** Flat stops: count × [offset, r, g, b], then optional alpha stops × [offset, alpha] (all 0..1). */
  stops: Prop<number[]>;
  highlight?: Prop<number> | undefined;
  highlightAngle?: Prop<number> | undefined;
}

export interface Dash {
  kind: "dash" | "gap" | "offset";
  value: Prop<number>;
}

type Named = { name?: string | undefined };
export type ImportedShape =
  | (Named & { kind: "group"; enabled?: boolean | undefined; items: ImportedShape[] })
  | (Named & { kind: "rect"; position: Prop<number[]>; size: Prop<number[]>; roundness: Prop<number>; reversed?: boolean | undefined })
  | (Named & { kind: "ellipse"; position: Prop<number[]>; size: Prop<number[]>; reversed?: boolean | undefined })
  | (Named & {
    kind: "star"; star: "star" | "polygon"; points: Prop<number>; position: Prop<number[]>; rotation: Prop<number>;
    outerRadius: Prop<number>; outerRoundness: Prop<number>; innerRadius?: Prop<number> | undefined;
    innerRoundness?: Prop<number> | undefined; reversed?: boolean | undefined;
  })
  | (Named & { kind: "path"; path: Prop<PathCommand[]>; reversed?: boolean | undefined })
  | (Named & {
    kind: "fill"; color: Prop<number[]>; opacity: Prop<number>; rule: "nonzero" | "evenodd";
    gradient?: Gradient | undefined;
  })
  | (Named & {
    kind: "stroke"; color: Prop<number[]>; opacity: Prop<number>; width: Prop<number>;
    cap: "butt" | "round" | "square"; join: "miter" | "round" | "bevel"; miterLimit: number;
    dashes?: Dash[] | undefined; gradient?: Gradient | undefined;
  })
  | (Named & { kind: "trim"; start: Prop<number>; end: Prop<number>; offset: Prop<number>; mode: "simultaneous" | "individual" })
  | (Named & {
    kind: "repeater"; copies: Prop<number>; offset: Prop<number>; composite: "above" | "below";
    transform: ShapeTransform & { startOpacity: Prop<number>; endOpacity: Prop<number> };
  })
  | (Named & { kind: "transform" } & ShapeTransform);

export interface ImportedMask {
  mode: "add" | "subtract" | "intersect" | "none";
  path: Prop<PathCommand[]>;
  opacity: Prop<number>;
  inverted: boolean;
  expansion?: Prop<number> | undefined;
}

export interface ImportedText {
  text: string;
  font: string;
  size: number;
  fill?: number[] | undefined;
  stroke?: number[] | undefined;
  strokeWidth?: number | undefined;
  justify: "left" | "center" | "right";
  tracking: number;
  lineHeight: number;
}

export type LayerSource =
  | { comp: string }
  | { asset: string }
  | { color: number[]; width: number; height: number };

export interface ImportedLayer {
  id: string;
  name: string;
  kind: LayerKind;
  parent?: string | undefined;
  in: number;
  out: number;
  startOffset: number;
  enabled: boolean;
  threeD?: boolean | undefined;
  blend?: string | undefined;
  opacity: Prop<number>;
  transform: LayerTransform;
  source?: LayerSource | undefined;
  text?: ImportedText | undefined;
  shapes?: ImportedShape[] | undefined;
  masks?: ImportedMask[] | undefined;
}

export interface ImportedMarker {
  t: number;
  name: string;
  duration?: number | undefined;
}

export interface ImportedComp {
  id: string;
  name: string;
  width: number;
  height: number;
  fps: number;
  duration: number;
  background?: number[] | undefined;
  layers: ImportedLayer[];
  camera?: Record<string, unknown> | undefined;
  markers?: ImportedMarker[] | undefined;
}

export interface ImportedAsset {
  id: string;
  kind: "image";
  width: number;
  height: number;
  /** An embedded `data:image/…` URL, kept as text (never fetched or decoded here). */
  src?: string | undefined;
  /** An external file name (folder + file) for the host to resolve; never fetched. */
  ref?: string | undefined;
}

export type ImportResult =
  | { ok: true; comp: ImportedComp; comps: ImportedComp[]; assets: ImportedAsset[]; warnings: string[] }
  | { ok: false; error: string; warnings: string[] };

export interface LottieImportOptions {
  /** Max JSON text length in characters (default 20 MB). */
  maxBytes?: number | undefined;
}

export const LOTTIE_LIMITS = {
  bytes: 20 * 1024 * 1024,
  precompDepth: 16,
  groupDepth: 32,
  layers: 10_000,
  shapes: 200_000,
  keys: 10_000,
  vertices: 100_000,
  warnings: 200,
} as const;

// ---------------------------------------------------------------- shared helpers (also used by svg.ts)

/** Static prop. */
export const pv = <T>(value: T): Prop<T> => ({ value });

/**
 * Cubic-bezier segment ease (normalized control points x1,y1,x2,y2) → our ease: out of the first key and in of the
 * second, each `[influence 0..1, speed units/s]`; `dv` = |Δvalue|, `dt` = segment duration in seconds.
 */
export function bezierEase(x1: number, y1: number, x2: number, y2: number, dv: number, dt: number): { out: [number, number]; in: [number, number] } {
  const rate = dt > 0 ? dv / dt : 0;
  const ox = clamp(x1, 0, 1), ix = clamp(x2, 0, 1);
  const outSpeed = ox > 1e-9 ? (y1 / ox) * rate : 0;
  const inSpeed = 1 - ix > 1e-9 ? ((1 - y2) / (1 - ix)) * rate : 0;
  return { out: [ox, outSpeed], in: [1 - ix, inSpeed] };
}

/** |b − a| of numbers or vectors (null when not measurable). */
export function magnitude(a: unknown, b: unknown): number | null {
  if (typeof a === "number" && typeof b === "number") return Math.abs(b - a);
  if (Array.isArray(a) && Array.isArray(b) && a.every((x) => typeof x === "number") && b.every((x) => typeof x === "number")) {
    let s = 0;
    const n = Math.max(a.length, b.length);
    for (let i = 0; i < n; i++) { const d = ((b[i] as number | undefined) ?? 0) - ((a[i] as number | undefined) ?? 0); s += d * d; }
    return Math.sqrt(s);
  }
  return null;
}

export const clamp = (x: number, lo: number, hi: number): number => (x < lo ? lo : x > hi ? hi : x);

// ---------------------------------------------------------------- reading untrusted JSON

type Raw = Record<string, unknown>;
const isObj = (x: unknown): x is Raw => typeof x === "object" && x !== null && !Array.isArray(x);
const own = (o: unknown, k: string): unknown => (isObj(o) && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
const fin = (x: unknown, d = 0): number => (typeof x === "number" && Number.isFinite(x) ? x : d);
const text = (x: unknown, d = ""): string => (typeof x === "string" ? x.slice(0, 10_000) : d);
const isNumArr = (x: unknown): x is number[] => Array.isArray(x) && x.every((e) => typeof e === "number" && Number.isFinite(e));

class Ctx {
  fr = 30;
  warnings = new Set<string>();
  layerCount = 0;
  shapeCount = 0;
  vertexCount = 0;
  assets = new Map<string, Raw>();
  comps = new Map<string, ImportedComp>();
  building = new Set<string>();
  images = new Map<string, ImportedAsset>();
  warn(msg: string): void {
    if (this.warnings.size < LOTTIE_LIMITS.warnings) this.warnings.add(msg);
  }
}

class Abort {
  message: string;
  constructor(message: string) { this.message = message; }
}

// ---------------------------------------------------------------- props and keys

type Conv<T> = (v: unknown) => T | null;
type Mag<T> = (a: T, b: T) => number | null;

const scalar = (mult = 1): Conv<number> => (v) => {
  const x = Array.isArray(v) ? v[0] : v;
  return typeof x === "number" && Number.isFinite(x) ? x * mult : null;
};
const vector = (mult = 1): Conv<number[]> => (v) => {
  if (typeof v === "number" && Number.isFinite(v)) return [v * mult];
  return isNumArr(v) ? v.map((x) => x * mult) : null;
};
const color: Conv<number[]> = (v) => {
  if (!isNumArr(v) || v.length < 3) return null;
  const big = v.slice(0, 3).some((x) => x > 1);
  const c = v.slice(0, 4).map((x, i) => (big && i < 3 ? x / 255 : x));
  if (c.length === 3) c.push(1);
  return c.map((x) => clamp(x, 0, 1));
};
const numbers: Conv<number[]> = (v) => (isNumArr(v) ? v.slice() : null);

function pathConv(ctx: Ctx): Conv<PathCommand[]> {
  return (v) => {
    const s = Array.isArray(v) ? v[0] : v;
    const vs = own(s, "v"), is = own(s, "i"), os = own(s, "o");
    if (!Array.isArray(vs)) return null;
    ctx.vertexCount += vs.length;
    if (ctx.vertexCount > LOTTIE_LIMITS.vertices) throw new Abort("too many path vertices");
    const pt = (arr: unknown, j: number): [number, number] => {
      const p = Array.isArray(arr) ? arr[j] : undefined;
      return isNumArr(p) ? [p[0] ?? 0, p[1] ?? 0] : [0, 0];
    };
    const n = vs.length;
    if (n === 0) return [];
    const out: PathCommand[] = [];
    const v0 = pt(vs, 0);
    out.push(["M", v0[0], v0[1]]);
    const seg = (a: number, b: number): void => {
      const va = pt(vs, a), vb = pt(vs, b), oa = pt(os, a), ib = pt(is, b);
      out.push(["C", va[0] + oa[0], va[1] + oa[1], vb[0] + ib[0], vb[1] + ib[1], vb[0], vb[1]]);
    };
    for (let j = 0; j + 1 < n; j++) seg(j, j + 1);
    if (own(s, "c") === true) { seg(n - 1, 0); out.push(["Z"]); }
    return out;
  };
}

/** A Lottie animatable property → Prop<T> (static, keyed, or the default when absent/invalid). */
function prop<T>(ctx: Ctx, raw: unknown, conv: Conv<T>, def: T, mag: Mag<T> | null, where: string): Prop<T> {
  if (!isObj(raw)) return pv(def);
  const k = own(raw, "k");
  const expr = own(raw, "x");
  const animated = own(raw, "a") === 1 || (Array.isArray(k) && k.length > 0 && isObj(k[0]) && typeof own(k[0], "t") === "number");
  let out: Prop<T>;
  if (!animated) {
    const v = conv(k);
    if (v === null && k !== undefined) ctx.warn(`${where}: unreadable value, default used`);
    out = pv(v ?? def);
  } else {
    out = keysOf(ctx, Array.isArray(k) ? k : [], conv, def, mag, where);
  }
  if (typeof expr === "string" && expr.length > 0) {
    ctx.warn(`${where}: Lottie expression (JavaScript) kept as text; it may not run in the March expression language`);
    out.expr = expr.slice(0, 4096);
  }
  return out;
}

function keysOf<T>(ctx: Ctx, list: unknown[], conv: Conv<T>, def: T, mag: Mag<T> | null, where: string): Prop<T> {
  if (list.length > LOTTIE_LIMITS.keys) throw new Abort(`${where}: too many keyframes`);
  const pairs: { raw: Raw; key: Key<T> }[] = [];
  let prevEnd: unknown;
  for (const kf of list) {
    if (!isObj(kf)) continue;
    const s = own(kf, "s");
    const v = conv(s !== undefined ? s : prevEnd);
    prevEnd = own(kf, "e");
    if (v === null) continue;
    const key: Key<T> = { t: fin(own(kf, "t")) / ctx.fr, v };
    if (own(kf, "h") === 1) key.hold = true;
    pairs.push({ raw: kf, key });
  }
  if (pairs.length === 0) { ctx.warn(`${where}: no readable keyframes, default used`); return pv(def); }
  pairs.sort((a, b) => a.key.t - b.key.t);
  const tan = (t: unknown, axis: "x" | "y", d: number): number => {
    const x = own(t, axis);
    return fin(Array.isArray(x) ? x[0] : x, d);
  };
  for (let j = 0; j + 1 < pairs.length; j++) {
    const a = pairs[j]!, b = pairs[j + 1]!;
    const o = own(a.raw, "o"), i = own(a.raw, "i");
    if (!a.key.hold && isObj(o) && isObj(i)) {
      const dv = mag ? mag(a.key.v, b.key.v) ?? 1 : 1;
      const e = bezierEase(tan(o, "x", 0), tan(o, "y", 0), tan(i, "x", 1), tan(i, "y", 1), dv, b.key.t - a.key.t);
      (a.key.ease ??= {}).out = e.out;
      (b.key.ease ??= {}).in = e.in;
    }
    const to = own(a.raw, "to"), ti = own(a.raw, "ti");
    if (isNumArr(to) && isNumArr(ti)) {
      const zero = to.map(() => 0);
      a.key.spatial = { in: a.key.spatial?.in ?? zero, out: to.slice() };
      b.key.spatial = { in: ti.slice(), out: zero };
    }
  }
  return { keys: pairs.map((p) => p.key) };
}

const pNum = (ctx: Ctx, raw: unknown, def: number, where: string, mult = 1): Prop<number> => prop(ctx, raw, scalar(mult), def, magnitude, where);
const pVec = (ctx: Ctx, raw: unknown, def: number[], where: string, mult = 1): Prop<number[]> => prop(ctx, raw, vector(mult), def, magnitude, where);
const pColor = (ctx: Ctx, raw: unknown, where: string): Prop<number[]> => prop(ctx, raw, color, [0, 0, 0, 1], magnitude, where);
const pPath = (ctx: Ctx, raw: unknown, where: string): Prop<PathCommand[]> => prop(ctx, raw, pathConv(ctx), [], null, where);

/** Static value or linear evaluation of number keys (for merging split position dimensions). */
export function sampleNumber(p: Prop<number>, t: number): number {
  if ("value" in p) return p.value;
  const ks = p.keys;
  if (t <= ks[0]!.t) return ks[0]!.v;
  for (let j = 0; j + 1 < ks.length; j++) {
    const a = ks[j]!, b = ks[j + 1]!;
    if (t <= b.t) return a.hold || b.t === a.t ? (t < b.t ? a.v : b.v) : a.v + (b.v - a.v) * ((t - a.t) / (b.t - a.t));
  }
  return ks[ks.length - 1]!.v;
}

function position(ctx: Ctx, raw: unknown, where: string): Prop<number[]> {
  if (own(raw, "s") === true) {
    const dims = (["x", "y", "z"] as const).filter((d) => own(raw, d) !== undefined).map((d) => pNum(ctx, own(raw, d), 0, `${where}.${d}`));
    if (dims.every((d) => "value" in d)) return pv(dims.map((d) => (d as { value: number }).value));
    ctx.warn(`${where}: separated position dimensions merged (eases approximated as linear)`);
    const times = [...new Set(dims.flatMap((d) => ("keys" in d ? d.keys.map((k) => k.t) : [])))].sort((a, b) => a - b);
    return { keys: times.map((t) => ({ t, v: dims.map((d) => sampleNumber(d, t)) })) };
  }
  return pVec(ctx, raw, [0, 0], where);
}

function layerTransform(ctx: Ctx, ks: unknown, where: string, shape = false): { transform: LayerTransform; opacity: Prop<number> } {
  const rot = own(ks, "rz") ?? own(ks, "r");
  if (own(ks, "rx") !== undefined || own(ks, "ry") !== undefined || own(ks, "or") !== undefined) {
    ctx.warn(`${where}: 3D x/y rotation and orientation are not imported`);
  }
  if (!shape && own(ks, "sk") !== undefined && fin(own(own(ks, "sk"), "k")) !== 0) ctx.warn(`${where}: layer skew is not imported`);
  return {
    transform: {
      anchor: pVec(ctx, own(ks, "a"), [0, 0], `${where}.anchor`),
      position: position(ctx, own(ks, "p"), `${where}.position`),
      scale: pVec(ctx, own(ks, "s"), [1, 1], `${where}.scale`, 0.01),
      rotation: pNum(ctx, rot, 0, `${where}.rotation`),
    },
    opacity: pNum(ctx, own(ks, "o"), 1, `${where}.opacity`, 0.01),
  };
}

function shapeTransform(ctx: Ctx, tr: unknown, where: string): ShapeTransform {
  const { transform, opacity } = layerTransform(ctx, tr, where, true);
  return {
    ...transform,
    opacity,
    skew: pNum(ctx, own(tr, "sk"), 0, `${where}.skew`),
    skewAxis: pNum(ctx, own(tr, "sa"), 0, `${where}.skewAxis`),
  };
}

// ---------------------------------------------------------------- shapes

function gradient(ctx: Ctx, it: Raw, where: string): Gradient {
  const g = own(it, "g");
  const g0: Gradient = {
    type: own(it, "t") === 2 ? "radial" : "linear",
    start: pVec(ctx, own(it, "s"), [0, 0], `${where}.start`),
    end: pVec(ctx, own(it, "e"), [100, 0], `${where}.end`),
    count: Math.max(0, Math.min(256, Math.floor(fin(own(g, "p"))))),
    stops: prop(ctx, own(g, "k"), numbers, [0, 0, 0, 0, 1, 1, 1, 1], null, `${where}.stops`),
  };
  if (g0.type === "radial") {
    if (own(it, "h") !== undefined) g0.highlight = pNum(ctx, own(it, "h"), 0, `${where}.highlight`, 0.01);
    if (own(it, "a") !== undefined) g0.highlightAngle = pNum(ctx, own(it, "a"), 0, `${where}.highlightAngle`);
  }
  return g0;
}

const firstStopColor = (g: Gradient): number[] => {
  const s = "value" in g.stops ? g.stops.value : g.stops.keys[0]?.v ?? [];
  return [s[1] ?? 0, s[2] ?? 0, s[3] ?? 0, 1];
};

function strokeBits(ctx: Ctx, it: Raw, where: string): { width: Prop<number>; cap: "butt" | "round" | "square"; join: "miter" | "round" | "bevel"; miterLimit: number; dashes?: Dash[] } {
  const lc = own(it, "lc"), lj = own(it, "lj");
  const out: { width: Prop<number>; cap: "butt" | "round" | "square"; join: "miter" | "round" | "bevel"; miterLimit: number; dashes?: Dash[] } = {
    width: pNum(ctx, own(it, "w"), 1, `${where}.width`),
    cap: lc === 2 ? "round" : lc === 3 ? "square" : "butt",
    join: lj === 2 ? "round" : lj === 3 ? "bevel" : "miter",
    miterLimit: fin(own(it, "ml"), 4),
  };
  const d = own(it, "d");
  if (Array.isArray(d) && d.length > 0) {
    out.dashes = d.slice(0, 64).filter(isObj).map((x) => ({
      kind: own(x, "n") === "g" ? "gap" : own(x, "n") === "o" ? "offset" : "dash",
      value: pNum(ctx, own(x, "v"), 0, `${where}.dash`),
    }));
  }
  return out;
}

function shapes(ctx: Ctx, items: unknown, depth: number, where: string): ImportedShape[] {
  if (!Array.isArray(items)) return [];
  if (depth > LOTTIE_LIMITS.groupDepth) throw new Abort("shape groups are nested too deeply");
  const out: ImportedShape[] = [];
  for (const it of items) {
    if (!isObj(it)) continue;
    if (++ctx.shapeCount > LOTTIE_LIMITS.shapes) throw new Abort("too many shapes");
    const ty = own(it, "ty");
    const nm = text(own(it, "nm"), String(ty));
    const w = `${where}/${nm}`;
    const hidden = own(it, "hd") === true;
    const reversed = own(it, "d") === 3 ? { reversed: true } : {};
    const named = { name: nm };
    switch (ty) {
      case "gr": {
        const g: ImportedShape = { kind: "group", ...named, items: shapes(ctx, own(it, "it"), depth + 1, w) };
        if (hidden) g.enabled = false;
        out.push(g);
        continue;
      }
    }
    if (hidden) continue;
    switch (ty) {
      case "rc":
        out.push({ kind: "rect", ...named, position: pVec(ctx, own(it, "p"), [0, 0], `${w}.position`), size: pVec(ctx, own(it, "s"), [100, 100], `${w}.size`), roundness: pNum(ctx, own(it, "r"), 0, `${w}.roundness`), ...reversed });
        break;
      case "el":
        out.push({ kind: "ellipse", ...named, position: pVec(ctx, own(it, "p"), [0, 0], `${w}.position`), size: pVec(ctx, own(it, "s"), [100, 100], `${w}.size`), ...reversed });
        break;
      case "sr": {
        const star = own(it, "sy") === 2 ? "polygon" : "star";
        const s: ImportedShape = {
          kind: "star", ...named, star, points: pNum(ctx, own(it, "pt"), 5, `${w}.points`),
          position: pVec(ctx, own(it, "p"), [0, 0], `${w}.position`), rotation: pNum(ctx, own(it, "r"), 0, `${w}.rotation`),
          outerRadius: pNum(ctx, own(it, "or"), 50, `${w}.outerRadius`), outerRoundness: pNum(ctx, own(it, "os"), 0, `${w}.outerRoundness`, 0.01),
          ...reversed,
        };
        if (star === "star") {
          s.innerRadius = pNum(ctx, own(it, "ir"), 25, `${w}.innerRadius`);
          s.innerRoundness = pNum(ctx, own(it, "is"), 0, `${w}.innerRoundness`, 0.01);
        }
        out.push(s);
        break;
      }
      case "sh":
        out.push({ kind: "path", ...named, path: pPath(ctx, own(it, "ks"), `${w}.path`), ...reversed });
        break;
      case "fl":
        out.push({ kind: "fill", ...named, color: pColor(ctx, own(it, "c"), `${w}.color`), opacity: pNum(ctx, own(it, "o"), 1, `${w}.opacity`, 0.01), rule: own(it, "r") === 2 ? "evenodd" : "nonzero" });
        break;
      case "st":
        out.push({ kind: "stroke", ...named, color: pColor(ctx, own(it, "c"), `${w}.color`), opacity: pNum(ctx, own(it, "o"), 1, `${w}.opacity`, 0.01), ...strokeBits(ctx, it, w) });
        break;
      case "gf": {
        const gradientFill = gradient(ctx, it, w);
        out.push({ kind: "fill", ...named, color: pv(firstStopColor(gradientFill)), opacity: pNum(ctx, own(it, "o"), 1, `${w}.opacity`, 0.01), rule: own(it, "r") === 2 ? "evenodd" : "nonzero", gradient: gradientFill });
        break;
      }
      case "gs": {
        const gradientStroke = gradient(ctx, it, w);
        out.push({ kind: "stroke", ...named, color: pv(firstStopColor(gradientStroke)), opacity: pNum(ctx, own(it, "o"), 1, `${w}.opacity`, 0.01), ...strokeBits(ctx, it, w), gradient: gradientStroke });
        break;
      }
      case "tm":
        out.push({ kind: "trim", ...named, start: pNum(ctx, own(it, "s"), 0, `${w}.start`, 0.01), end: pNum(ctx, own(it, "e"), 1, `${w}.end`, 0.01), offset: pNum(ctx, own(it, "o"), 0, `${w}.offset`), mode: own(it, "m") === 2 ? "individual" : "simultaneous" });
        break;
      case "rp": {
        const tr = own(it, "tr");
        out.push({
          kind: "repeater", ...named, copies: pNum(ctx, own(it, "c"), 1, `${w}.copies`), offset: pNum(ctx, own(it, "o"), 0, `${w}.offset`),
          composite: own(it, "m") === 2 ? "below" : "above",
          transform: { ...shapeTransform(ctx, tr, `${w}.transform`), startOpacity: pNum(ctx, own(tr, "so"), 1, `${w}.startOpacity`, 0.01), endOpacity: pNum(ctx, own(tr, "eo"), 1, `${w}.endOpacity`, 0.01) },
        });
        break;
      }
      case "tr":
        out.push({ kind: "transform", ...named, ...shapeTransform(ctx, it, w) });
        break;
      default:
        ctx.warn(`${w}: shape item "${text(ty, "?")}" is not supported (skipped)`);
    }
  }
  return out;
}

// ---------------------------------------------------------------- layers

const BLEND = ["normal", "multiply", "screen", "overlay", "darken", "lighten", "color-dodge", "color-burn", "hard-light", "soft-light", "difference", "exclusion", "hue", "saturation", "color", "luminosity"];
const KIND: Record<number, LayerKind> = { 0: "comp", 1: "solid", 2: "image", 3: "null", 4: "shape", 5: "text", 9: "video", 12: "adjustment", 13: "camera", 14: "light" };

function hexColor(s: unknown): number[] {
  const m = typeof s === "string" ? /^#?([0-9a-f]{6})$/i.exec(s.trim()) : null;
  if (!m) return [0, 0, 0, 1];
  const n = parseInt(m[1]!, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, 1];
}

function imageAsset(ctx: Ctx, id: string, a: Raw): ImportedAsset {
  const got = ctx.images.get(id);
  if (got) return got;
  const p = text(own(a, "p"));
  const asset: ImportedAsset = { id, kind: "image", width: fin(own(a, "w")), height: fin(own(a, "h")) };
  if (/^data:image\/(png|jpe?g|gif|webp|avif);base64,[A-Za-z0-9+/=\s]*$/i.test(p)) asset.src = p;
  else if (p.startsWith("data:")) ctx.warn(`asset ${id}: unsupported embedded data (dropped)`);
  else if (p) {
    asset.ref = (text(own(a, "u")) + p).slice(0, 1024);
    ctx.warn(`asset ${id}: external image "${asset.ref}" is a reference only (not loaded)`);
  }
  ctx.images.set(id, asset);
  return asset;
}

function text0(ctx: Ctx, t: unknown, where: string): ImportedText | undefined {
  const keys = own(own(t, "d"), "k");
  const first = Array.isArray(keys) ? own(keys[0], "s") : undefined;
  if (!isObj(first)) { ctx.warn(`${where}: text document missing`); return undefined; }
  if (Array.isArray(keys) && keys.length > 1) ctx.warn(`${where}: animated text documents: only the first is imported`);
  const animators = own(t, "a");
  if (Array.isArray(animators) && animators.length > 0) ctx.warn(`${where}: text animators are not imported`);
  if (isObj(own(t, "p")) && Object.keys(own(t, "p") as Raw).length > 0) ctx.warn(`${where}: text on a path is not imported`);
  const j = own(first, "j");
  const out: ImportedText = {
    text: text(own(first, "t")).replace(/\r\n?|\u0003/g, "\n"),
    font: text(own(first, "f"), "sans-serif"),
    size: fin(own(first, "s"), 36),
    justify: j === 1 ? "right" : j === 2 ? "center" : "left",
    tracking: fin(own(first, "tr")),
    lineHeight: fin(own(first, "lh"), fin(own(first, "s"), 36) * 1.2),
  };
  const fc = color(own(first, "fc"));
  if (fc) out.fill = fc;
  const sc = color(own(first, "sc"));
  if (sc) { out.stroke = sc; out.strokeWidth = fin(own(first, "sw")); }
  return out;
}

const MASK_MODE: Record<string, ImportedMask["mode"]> = { a: "add", s: "subtract", i: "intersect", n: "none" };

function masks(ctx: Ctx, list: unknown, where: string): ImportedMask[] | undefined {
  if (!Array.isArray(list) || list.length === 0) return undefined;
  return list.slice(0, 256).filter(isObj).map((m, i) => {
    const raw = text(own(m, "mode"), "a");
    let mode = MASK_MODE[raw];
    if (!mode) { ctx.warn(`${where}: mask mode "${raw}" imported as add`); mode = "add"; }
    const mask: ImportedMask = {
      mode,
      path: pPath(ctx, own(m, "pt"), `${where}.mask${i}`),
      opacity: pNum(ctx, own(m, "o"), 1, `${where}.mask${i}.opacity`, 0.01),
      inverted: own(m, "inv") === true,
    };
    if (own(m, "x") !== undefined) mask.expansion = pNum(ctx, own(m, "x"), 0, `${where}.mask${i}.expansion`);
    return mask;
  });
}

function layers(ctx: Ctx, list: unknown, depth: number, compName: string, size: { w: number; h: number }): ImportedLayer[] {
  if (!Array.isArray(list)) return [];
  const out: ImportedLayer[] = [];
  const ids = new Set<string>();
  list.forEach((L, idx) => {
    if (!isObj(L)) return;
    if (++ctx.layerCount > LOTTIE_LIMITS.layers) throw new Abort("too many layers");
    const ty = own(L, "ty");
    const name = text(own(L, "nm"), `Layer ${idx + 1}`);
    const where = `${compName}/${name}`;
    const kind = typeof ty === "number" ? KIND[ty] : undefined;
    if (!kind) { ctx.warn(`${where}: layer type ${String(ty)} is not supported (skipped)`); return; }
    const ind = own(L, "ind");
    const id = `L${typeof ind === "number" ? ind : `#${idx}`}`;
    if (ids.has(id)) ctx.warn(`${where}: duplicate layer index ${id}`);
    ids.add(id);
    const { transform, opacity } = layerTransform(ctx, own(L, "ks"), where);
    const layer: ImportedLayer = {
      id, name, kind,
      in: fin(own(L, "ip")) / ctx.fr,
      out: fin(own(L, "op")) / ctx.fr,
      startOffset: fin(own(L, "st")) / ctx.fr,
      enabled: own(L, "hd") !== true,
      opacity, transform,
    };
    const parent = own(L, "parent");
    if (typeof parent === "number") layer.parent = `L${parent}`;
    if (own(L, "ddd") === 1) layer.threeD = true;
    const bm = own(L, "bm");
    if (typeof bm === "number" && bm > 0) {
      const b = BLEND[bm];
      if (b) layer.blend = b; else ctx.warn(`${where}: blend mode ${bm} imported as normal`);
    }
    if (fin(own(L, "sr"), 1) !== 1) ctx.warn(`${where}: time stretch is not imported`);
    if (own(L, "tm") !== undefined) ctx.warn(`${where}: time remap is not imported`);
    if (own(L, "tt") !== undefined) ctx.warn(`${where}: track matte is not imported`);
    if (Array.isArray(own(L, "ef")) && (own(L, "ef") as unknown[]).length > 0) ctx.warn(`${where}: layer effects are not imported`);
    if (own(L, "ao") === 1) ctx.warn(`${where}: auto-orient is not imported`);
    const m = masks(ctx, own(L, "masksProperties"), where);
    if (m) layer.masks = m;
    const refId = text(own(L, "refId"));
    switch (kind) {
      case "solid":
        layer.source = { color: hexColor(own(L, "sc")), width: fin(own(L, "sw")), height: fin(own(L, "sh")) };
        break;
      case "image": case "video": {
        const a = ctx.assets.get(refId);
        if (!a) ctx.warn(`${where}: asset "${refId}" not found`);
        else if (kind === "image") { imageAsset(ctx, refId, a); layer.source = { asset: refId }; }
        else { ctx.warn(`${where}: video assets are references only`); layer.source = { asset: refId }; }
        break;
      }
      case "comp": {
        const c = precomp(ctx, refId, depth + 1, { w: fin(own(L, "w"), size.w), h: fin(own(L, "h"), size.h) });
        if (c) layer.source = { comp: c.id };
        break;
      }
      case "shape":
        layer.shapes = shapes(ctx, own(L, "shapes"), 0, where);
        break;
      case "text": {
        const t = text0(ctx, own(L, "t"), where);
        if (t) layer.text = t;
        break;
      }
      case "camera": case "light":
        ctx.warn(`${where}: ${kind} properties beyond the transform are not imported`);
        break;
    }
    out.push(layer);
  });
  for (const l of out) {
    if (l.parent !== undefined && !ids.has(l.parent)) { ctx.warn(`${compName}/${l.name}: parent ${l.parent} not found`); delete l.parent; }
  }
  // Parent cycles → drop the link that closes the loop.
  const byId = new Map(out.map((l) => [l.id, l]));
  for (const l of out) {
    const seen = new Set<string>([l.id]);
    for (let p = l.parent; p !== undefined; p = byId.get(p)?.parent) {
      if (seen.has(p)) { ctx.warn(`${compName}/${l.name}: parent cycle removed`); delete l.parent; break; }
      seen.add(p);
    }
  }
  return out;
}

function precomp(ctx: Ctx, refId: string, depth: number, size: { w: number; h: number }): ImportedComp | undefined {
  const got = ctx.comps.get(refId);
  if (got) return got;
  const a = ctx.assets.get(refId);
  if (!a || !Array.isArray(own(a, "layers"))) { ctx.warn(`precomp "${refId}" not found`); return undefined; }
  if (ctx.building.has(refId)) throw new Abort(`precomp "${refId}" contains itself`);
  if (depth > LOTTIE_LIMITS.precompDepth) throw new Abort("precomps are nested too deeply");
  ctx.building.add(refId);
  const w = fin(own(a, "w"), size.w), h = fin(own(a, "h"), size.h);
  const c: ImportedComp = {
    id: refId, name: text(own(a, "nm"), refId), width: w, height: h, fps: ctx.fr, duration: 0,
    layers: layers(ctx, own(a, "layers"), depth, refId, { w, h }),
  };
  c.duration = c.layers.reduce((m, l) => Math.max(m, l.out), 0);
  ctx.building.delete(refId);
  ctx.comps.set(refId, c);
  return c;
}

const versionOk = (v: unknown): boolean => {
  if (typeof v !== "string") return false;
  const [a = 0, b = 0] = v.split(".").map((x) => parseInt(x, 10) || 0);
  return a > 4 || (a === 4 && b >= 8);
};

/** Imports a Lottie animation (JSON text or an already parsed object). Never throws, never fetches. */
export function importLottie(input: string | unknown, options?: LottieImportOptions): ImportResult {
  const ctx = new Ctx();
  const done = (error: string): ImportResult => ({ ok: false, error, warnings: [...ctx.warnings] });
  let root: unknown = input;
  if (typeof input === "string") {
    const max = options?.maxBytes ?? LOTTIE_LIMITS.bytes;
    if (input.length > max) return done(`the file is larger than ${max} bytes`);
    try { root = JSON.parse(input); } catch { return done("not valid JSON"); }
  }
  if (!isObj(root)) return done("not a Lottie animation (expected an object)");
  if (!Array.isArray(own(root, "layers"))) return done("not a Lottie animation (no layers)");
  try {
    const fr = fin(own(root, "fr"), 0);
    if (!(fr > 0 && fr <= 240)) return done("invalid frame rate");
    ctx.fr = fr;
    if (!versionOk(own(root, "v"))) ctx.warn(`Lottie version ${text(own(root, "v"), "unknown")} is older than 4.8; import may be incomplete`);
    const assets = own(root, "assets");
    if (Array.isArray(assets)) {
      for (const a of assets.slice(0, 10_000)) {
        const id = own(a, "id");
        if (isObj(a) && typeof id === "string" && id) ctx.assets.set(id, a);
      }
    }
    const w = fin(own(root, "w"), 0), h = fin(own(root, "h"), 0);
    if (!(w > 0 && h > 0 && w <= 16384 && h <= 16384)) return done("invalid size");
    const ip = fin(own(root, "ip")), op = fin(own(root, "op"));
    if (ip !== 0) ctx.warn("the animation does not start at frame 0; times are kept absolute");
    const comp: ImportedComp = {
      id: "root", name: text(own(root, "nm"), "Lottie"), width: w, height: h, fps: fr,
      duration: Math.max(0, op - ip) / fr,
      layers: layers(ctx, own(root, "layers"), 0, "root", { w, h }),
    };
    const mk = own(root, "markers");
    if (Array.isArray(mk) && mk.length > 0) {
      comp.markers = mk.slice(0, 1000).filter(isObj).map((m) => {
        const marker: ImportedMarker = { t: fin(own(m, "tm")) / fr, name: text(own(m, "cm")) };
        const dr = fin(own(m, "dr"));
        if (dr > 0) marker.duration = dr / fr;
        return marker;
      });
    }
    if (Array.isArray(own(root, "fonts")) || isObj(own(root, "fonts"))) ctx.warn("fonts are not embedded; text uses the font family names");
    if (Array.isArray(own(root, "chars"))) ctx.warn("glyph shapes (chars) are not imported");
    return { ok: true, comp, comps: [...ctx.comps.values()], assets: [...ctx.images.values()], warnings: [...ctx.warnings] };
  } catch (e) {
    if (e instanceof Abort) return done(e.message);
    return done(e instanceof RangeError ? "the file is nested too deeply" : "the file could not be imported");
  }
}
