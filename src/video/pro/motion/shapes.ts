// Shape layers (march/video/pro/motion/shapes): rect, ellipse, star, polygon and bezier paths, solid and gradient
// fills and strokes, trim paths by arc length (simultaneously or individually), repeaters, groups with transforms and
// motion along a path. Output is plain path commands [["M",x,y],["C",…],["Z"]] with a paint and a 2D matrix.
//
// Pseudocode (semantic-map vocabulary):
//   READ prop shape items (geometry, paints, modifiers, groups)
//   DERIVE geometry → path commands (cubic arcs for ellipses and round corners)
//   DERIVE trim (arc-length table per segment → split cubics at the start/end lengths)
//   DERIVE repeater (copies × compounded transform, opacity ramp)
//   EMIT drawables bottom → top { path, paint, m, opacity }
import type { Color, PathData, Prop } from "./comp.ts";
import { valueAt } from "./keys.ts";
import { type Mat2D, mul2D } from "./transform.ts";
import { clamp } from "../../../core/util.ts";

export type Cmd = ["M", number, number] | ["L", number, number] | ["C", number, number, number, number, number, number] | ["Z"];

export interface ShapeTransform {
  anchor?: Prop<number[]> | undefined;
  position?: Prop<number[]> | undefined;
  scale?: Prop<number[]> | undefined;
  rotation?: Prop<number> | undefined;
  opacity?: Prop<number> | undefined;
}
export interface GradientStop { at: number; color: Color }
type Opt<T> = T | undefined;
export type ShapeItem =
  | { type: "rect"; size: Prop<number[]>; position?: Opt<Prop<number[]>>; roundness?: Opt<Prop<number>> }
  | { type: "ellipse"; size: Prop<number[]>; position?: Opt<Prop<number[]>> }
  | { type: "star" | "polygon"; points: Prop<number>; outerRadius: Prop<number>; innerRadius?: Opt<Prop<number>>; position?: Opt<Prop<number[]>>; rotation?: Opt<Prop<number>> }
  | { type: "path"; path: PathData }
  | { type: "fill"; color: Prop<Color>; opacity?: Opt<Prop<number>>; rule?: Opt<"nonzero" | "evenodd"> }
  | { type: "stroke"; color: Prop<Color>; width: Prop<number>; opacity?: Opt<Prop<number>>; dash?: Opt<number[]>; dashOffset?: Opt<Prop<number>>; cap?: Opt<"butt" | "round" | "square">; join?: Opt<"miter" | "round" | "bevel">; miter?: Opt<number> }
  | { type: "gradientFill" | "gradientStroke"; gradient: "linear" | "radial"; start: Prop<number[]>; end: Prop<number[]>; stops: GradientStop[]; opacity?: Opt<Prop<number>>; width?: Opt<Prop<number>>; cap?: Opt<"butt" | "round" | "square">; join?: Opt<"miter" | "round" | "bevel"> }
  | { type: "trim"; start?: Opt<Prop<number>>; end?: Opt<Prop<number>>; offset?: Opt<Prop<number>>; mode?: Opt<"simultaneous" | "individual"> }
  | { type: "repeater"; copies: Prop<number>; offset?: Opt<number>; transform?: Opt<ShapeTransform & { startOpacity?: Opt<number>; endOpacity?: Opt<number> }>; composite?: Opt<"above" | "below"> }
  | { type: "group"; name?: Opt<string>; items: ShapeItem[]; transform?: Opt<ShapeTransform> };

export interface Paint {
  kind: "fill" | "stroke";
  color?: Color | undefined;
  gradient?: { type: "linear" | "radial"; start: number[]; end: number[]; stops: GradientStop[] } | undefined;
  width?: number | undefined;
  dash?: number[] | undefined;
  dashOffset?: number | undefined;
  cap?: "butt" | "round" | "square" | undefined;
  join?: "miter" | "round" | "bevel" | undefined;
  miter?: number | undefined;
  rule?: "nonzero" | "evenodd" | undefined;
}
export interface Drawable { path: Cmd[]; paint: Paint; m: Mat2D; opacity: number }

const K = 0.5522847498;
const I2D: Mat2D = [1, 0, 0, 1, 0, 0];
const xy = (v: number[] | undefined): [number, number] => [v?.[0] ?? 0, v?.[1] ?? 0];

// ---- geometry ---------------------------------------------------------------------------------------------------
/** Ellipse as four cubic arcs, clockwise from the top. */
export const ellipsePath = (cx: number, cy: number, w: number, h: number): Cmd[] => {
  const rx = w / 2, ry = h / 2, kx = rx * K, ky = ry * K;
  return [
    ["M", cx, cy - ry],
    ["C", cx + kx, cy - ry, cx + rx, cy - ky, cx + rx, cy],
    ["C", cx + rx, cy + ky, cx + kx, cy + ry, cx, cy + ry],
    ["C", cx - kx, cy + ry, cx - rx, cy + ky, cx - rx, cy],
    ["C", cx - rx, cy - ky, cx - kx, cy - ry, cx, cy - ry],
    ["Z"],
  ];
};

/** Rectangle centered at (cx, cy), clockwise from the top right, with optional round corners. */
export const rectPath = (cx: number, cy: number, w: number, h: number, r = 0): Cmd[] => {
  const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2;
  r = clamp(r, 0, Math.min(w, h) / 2);
  if (!r) return [["M", x1, y0], ["L", x1, y1], ["L", x0, y1], ["L", x0, y0], ["Z"]];
  const k = r * (1 - K);
  return [
    ["M", x1, y0 + r], ["L", x1, y1 - r], ["C", x1, y1 - k, x1 - k, y1, x1 - r, y1],
    ["L", x0 + r, y1], ["C", x0 + k, y1, x0, y1 - k, x0, y1 - r],
    ["L", x0, y0 + r], ["C", x0, y0 + k, x0 + k, y0, x0 + r, y0],
    ["L", x1 - r, y0], ["C", x1 - k, y0, x1, y0 + k, x1, y0 + r], ["Z"],
  ];
};

/** Star (inner radius set) or polygon, first point at the top. */
export const starPath = (cx: number, cy: number, points: number, outer: number, inner?: number, rotation = 0): Cmd[] => {
  const n = Math.max(3, Math.min(1000, Math.round(points))), star = inner !== undefined, steps = star ? n * 2 : n;
  const out: Cmd[] = [];
  for (let i = 0; i < steps; i++) {
    const a = ((rotation - 90) * Math.PI) / 180 + (i * 2 * Math.PI) / steps, r = star && i % 2 ? inner : outer;
    out.push([i ? "L" : "M", cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  out.push(["Z"]);
  return out;
};

/** Path data (vertices + relative tangents) as commands. */
export const pathFromData = (d: PathData): Cmd[] => {
  const v = d.v.slice(0, 100000), n = v.length;
  if (!n) return [];
  const p = (i: number) => xy(v[i]), ti = (i: number) => xy(d.i?.[i]), to = (i: number) => xy(d.o?.[i]);
  const seg = (a: number, b: number): Cmd => {
    const [ax, ay] = p(a), [bx, by] = p(b), [ox, oy] = to(a), [ix, iy] = ti(b);
    return ["C", ax + ox, ay + oy, bx + ix, by + iy, bx, by];
  };
  const out: Cmd[] = [["M", ...p(0)]];
  for (let i = 1; i < n; i++) out.push(seg(i - 1, i));
  if (d.closed) out.push(seg(n - 1, 0), ["Z"]);
  return out;
};

/** Commands with every point mapped by a 2D matrix. */
export const transformPath = (cmds: readonly Cmd[], m: Mat2D): Cmd[] => {
  const X = (x: number, y: number) => m[0] * x + m[2] * y + m[4], Y = (x: number, y: number) => m[1] * x + m[3] * y + m[5];
  return cmds.map((c): Cmd => c[0] === "Z" ? c
    : c[0] === "C" ? ["C", X(c[1], c[2]), Y(c[1], c[2]), X(c[3], c[4]), Y(c[3], c[4]), X(c[5], c[6]), Y(c[5], c[6])]
    : [c[0], X(c[1], c[2]), Y(c[1], c[2])]);
};

// ---- arc length -------------------------------------------------------------------------------------------------
/** A cubic segment [x0,y0,x1,y1,x2,y2,x3,y3]. */
type Seg = number[];
const SN = 24;
const at = (s: Seg, u: number, o: number) => { const m = 1 - u; return m * m * m * s[o]! + 3 * m * m * u * s[o + 2]! + 3 * m * u * u * s[o + 4]! + u * u * u * s[o + 6]!; };
const segTable = (s: Seg): Float64Array => {
  const t = new Float64Array(SN + 1);
  let px = s[0]!, py = s[1]!;
  for (let i = 1; i <= SN; i++) { const x = at(s, i / SN, 0), y = at(s, i / SN, 1); t[i] = t[i - 1]! + Math.hypot(x - px, y - py); px = x; py = y; }
  return t;
};
const paramAt = (t: Float64Array, L: number): number => {
  let i = 1;
  while (i < SN && t[i]! < L) i++;
  const a = t[i - 1]!, b = t[i]!;
  return (i - 1 + (b > a ? Math.min(1, Math.max(0, (L - a) / (b - a))) : 0)) / SN;
};
/** Sub-cubic between params u0 < u1 (de Casteljau). */
const subSeg = (s: Seg, u0: number, u1: number): Seg => {
  const split = (q: Seg, u: number): [Seg, Seg] => {
    const l = (a: number, b: number) => a + (b - a) * u;
    const [x0, y0, x1, y1, x2, y2, x3, y3] = q as [number, number, number, number, number, number, number, number];
    const ax = l(x0, x1), ay = l(y0, y1), bx = l(x1, x2), by = l(y1, y2), cx = l(x2, x3), cy = l(y2, y3);
    const dx = l(ax, bx), dy = l(ay, by), ex = l(bx, cx), ey = l(by, cy), fx = l(dx, ex), fy = l(dy, ey);
    return [[x0, y0, ax, ay, dx, dy, fx, fy], [fx, fy, ex, ey, cx, cy, x3, y3]];
  };
  const left = u1 < 1 ? split(s, u1)[0] : s;
  return u0 > 0 ? split(left, u0 / u1)[1] : left;
};

/** Subpaths of commands as cubic segments (lines become straight cubics, Z closes with a line). */
export const toSegments = (cmds: readonly Cmd[]): { segs: Seg[]; closed: boolean }[] => {
  const out: { segs: Seg[]; closed: boolean }[] = [];
  let cur: { segs: Seg[]; closed: boolean } | null = null, x = 0, y = 0, sx = 0, sy = 0;
  const line = (bx: number, by: number) => cur!.segs.push([x, y, x + (bx - x) / 3, y + (by - y) / 3, x + (2 * (bx - x)) / 3, y + (2 * (by - y)) / 3, bx, by]);
  for (const c of cmds) {
    if (c[0] === "M") { cur = { segs: [], closed: false }; out.push(cur); x = sx = c[1]; y = sy = c[2]; continue; }
    if (!cur) { cur = { segs: [], closed: false }; out.push(cur); }
    if (c[0] === "L") { line(c[1], c[2]); x = c[1]; y = c[2]; }
    else if (c[0] === "C") { cur.segs.push([x, y, c[1], c[2], c[3], c[4], c[5], c[6]]); x = c[5]; y = c[6]; }
    else { if (Math.hypot(x - sx, y - sy) > 1e-9) line(sx, sy); cur.closed = true; x = sx; y = sy; }
  }
  return out;
};

/** Arc length of a path. */
export const pathLength = (cmds: readonly Cmd[]): number =>
  toSegments(cmds).reduce((s, p) => p.segs.reduce((a, g) => a + segTable(g)[SN]!, s), 0);

/** Pieces of subpaths covering the lengths [a, b] of a list of subpaths laid end to end. */
const extract = (subs: { segs: Seg[] }[], a: number, b: number): Cmd[] => {
  const out: Cmd[] = [];
  let base = 0;
  for (const sp of subs) {
    let open = false;
    for (const s of sp.segs) {
      const t = segTable(s), L = t[SN]!, s0 = base, s1 = base + L;
      base = s1;
      if (s1 < a || s0 > b || L <= 0) { open = false; continue; }
      const u0 = paramAt(t, Math.max(0, a - s0)), u1 = paramAt(t, Math.min(L, b - s0));
      if (u1 <= u0) continue;
      const q = subSeg(s, u0, u1);
      if (!open) out.push(["M", q[0]!, q[1]!]);
      out.push(["C", q[2]!, q[3]!, q[4]!, q[5]!, q[6]!, q[7]!]);
      open = true;
    }
  }
  return out;
};

/**
 * Trim paths: keep [start, end] percent of the length, shifted by `offset` degrees (360 = one length).
 * "simultaneous" trims each path on its own; "individual" trims the paths as one sequence.
 */
export const trimPaths = (paths: readonly Cmd[][], start: number, end: number, offset = 0, mode: "simultaneous" | "individual" = "simultaneous"): Cmd[][] => {
  let s = start / 100, e = end / 100;
  if (s > e) [s, e] = [e, s];
  if (e - s >= 1) return paths.slice();
  if (e - s <= 1e-9) return [];
  const sh = s + offset / 360, f = sh - Math.floor(sh), g = f + (e - s);
  const cut = (subs: { segs: Seg[] }[]) => {
    const total = subs.reduce((n, p) => p.segs.reduce((m, x) => m + segTable(x)[SN]!, n), 0);
    const r = extract(subs, f * total, Math.min(1, g) * total);
    return g > 1 ? [...r, ...extract(subs, 0, (g - 1) * total)] : r;
  };
  if (mode === "individual") { const c = cut(paths.flatMap(toSegments)); return c.length ? [c] : []; }
  return paths.map((p) => cut(toSegments(p))).filter((c) => c.length);
};

/** Point and direction (degrees) at a fraction 0..1 of a path's length: motion along a path with auto-orient. */
export const alongPath = (cmds: readonly Cmd[], frac: number): { x: number; y: number; angle: number } => {
  const segs = toSegments(cmds).flatMap((p) => p.segs);
  const tabs = segs.map(segTable), total = tabs.reduce((n, t) => n + t[SN]!, 0);
  let L = Math.min(1, Math.max(0, frac)) * total;
  for (let i = 0; i < segs.length; i++) {
    const t = tabs[i]!, s = segs[i]!;
    if (L <= t[SN]! || i === segs.length - 1) {
      const u = paramAt(t, L), h = 1e-4;
      const ua = Math.max(0, u - h), ub = Math.min(1, u + h);
      return { x: at(s, u, 0), y: at(s, u, 1), angle: (Math.atan2(at(s, ub, 1) - at(s, ua, 1), at(s, ub, 0) - at(s, ua, 0)) * 180) / Math.PI };
    }
    L -= t[SN]!;
  }
  return { x: 0, y: 0, angle: 0 };
};

// ---- evaluation -------------------------------------------------------------------------------------------------
/** 2D matrix of a shape transform: T(position) · R · S · T(−anchor). */
export const shapeMatrix = (tr: ShapeTransform | undefined, t: number): Mat2D => {
  if (!tr) return I2D;
  const [ax, ay] = xy(tr.anchor && valueAt(tr.anchor, t)), [px, py] = xy(tr.position && valueAt(tr.position, t));
  const s = tr.scale ? valueAt(tr.scale, t) : [100, 100], r = ((tr.rotation ? valueAt(tr.rotation, t) : 0) * Math.PI) / 180;
  const sx = (s[0] ?? 100) / 100, sy = (s[1] ?? s[0] ?? 100) / 100, c = Math.cos(r), n = Math.sin(r);
  const m: Mat2D = [c * sx, n * sx, -n * sy, c * sy, px, py];
  return mul2D(m, [1, 0, 0, 1, -ax, -ay]);
};

const geometry = (it: ShapeItem, t: number): Cmd[] | null => {
  switch (it.type) {
    case "rect": { const [w, h] = xy(valueAt(it.size, t)), [x, y] = xy(it.position && valueAt(it.position, t)); return rectPath(x, y, w, h, it.roundness ? valueAt(it.roundness, t) : 0); }
    case "ellipse": { const [w, h] = xy(valueAt(it.size, t)), [x, y] = xy(it.position && valueAt(it.position, t)); return ellipsePath(x, y, w, h); }
    case "star": case "polygon": {
      const [x, y] = xy(it.position && valueAt(it.position, t));
      return starPath(x, y, valueAt(it.points, t), valueAt(it.outerRadius, t), it.type === "star" ? (it.innerRadius ? valueAt(it.innerRadius, t) : valueAt(it.outerRadius, t) / 2) : undefined, it.rotation ? valueAt(it.rotation, t) : 0);
    }
    case "path": return pathFromData(it.path);
    default: return null;
  }
};

const paintOf = (it: ShapeItem, t: number): { paint: Paint; opacity: number } | null => {
  const op = "opacity" in it && it.opacity ? valueAt(it.opacity, t) / 100 : 1;
  if (it.type === "fill") return { paint: { kind: "fill", color: valueAt(it.color, t), rule: it.rule }, opacity: op };
  if (it.type === "stroke")
    return { paint: { kind: "stroke", color: valueAt(it.color, t), width: valueAt(it.width, t), dash: it.dash, dashOffset: it.dashOffset ? valueAt(it.dashOffset, t) : undefined, cap: it.cap, join: it.join, miter: it.miter }, opacity: op };
  if (it.type === "gradientFill" || it.type === "gradientStroke")
    return {
      paint: {
        kind: it.type === "gradientFill" ? "fill" : "stroke",
        gradient: { type: it.gradient, start: valueAt(it.start, t), end: valueAt(it.end, t), stops: it.stops },
        width: it.width ? valueAt(it.width, t) : undefined, cap: it.cap, join: it.join,
      },
      opacity: op,
    };
  return null;
};

interface GroupResult { draws: Drawable[]; geo: Cmd[][] }

const evalGroup = (items: readonly ShapeItem[], t: number, depth: number): GroupResult => {
  let draws: Drawable[] = [], geo: Cmd[][] = [];
  if (depth > 32) return { draws, geo };
  for (const it of items) {
    const g = geometry(it, t);
    if (g) { geo.push(g); continue; }
    const p = paintOf(it, t);
    if (p) { if (geo.length) draws.push({ path: geo.flat(), paint: p.paint, m: I2D, opacity: p.opacity }); continue; }
    if (it.type === "group") {
      const r = evalGroup(it.items, t, depth + 1), m = shapeMatrix(it.transform, t);
      const op = it.transform?.opacity ? valueAt(it.transform.opacity, t) / 100 : 1;
      draws.push(...r.draws.map((d) => ({ ...d, m: mul2D(m, d.m), opacity: d.opacity * op })));
      geo.push(...r.geo.map((c) => transformPath(c, m)));
    } else if (it.type === "trim") {
      geo = trimPaths(geo, it.start ? valueAt(it.start, t) : 0, it.end ? valueAt(it.end, t) : 100, it.offset ? valueAt(it.offset, t) : 0, it.mode);
    } else if (it.type === "repeater") {
      const n = Math.max(0, Math.min(1000, Math.round(valueAt(it.copies, t)))), off = Math.round(it.offset ?? 0);
      const step = shapeMatrix(it.transform, t);
      const so = (it.transform?.startOpacity ?? 100) / 100, eo = (it.transform?.endOpacity ?? 100) / 100;
      const copies: GroupResult[] = [];
      for (let k = 0; k < n; k++) {
        let m = I2D;
        const j = k + off, base = j < 0 ? invert2D(step) : step;
        for (let q = 0; q < Math.abs(j); q++) m = mul2D(base, m);
        const op = n > 1 ? so + ((eo - so) * k) / (n - 1) : so;
        copies.push({ draws: draws.map((d) => ({ ...d, m: mul2D(m, d.m), opacity: d.opacity * op })), geo: geo.map((c) => transformPath(c, m)) });
      }
      if (it.composite !== "below") copies.reverse();
      draws = copies.flatMap((c) => c.draws);
      geo = copies.flatMap((c) => c.geo);
    }
  }
  return { draws, geo };
};

const invert2D = (m: Mat2D): Mat2D => {
  const d = m[0] * m[3] - m[1] * m[2] || 1;
  return [m[3] / d, -m[1] / d, -m[2] / d, m[0] / d, (m[2] * m[5] - m[3] * m[4]) / d, (m[1] * m[4] - m[0] * m[5]) / d];
};

/**
 * Evaluates shape items at layer time `t`: drawables bottom → top. A paint covers the geometry above it in its
 * group (child groups included); earlier items draw on top; a repeater copies everything above it.
 */
export const evalShapes = (items: readonly ShapeItem[], t: number): Drawable[] => evalGroup(items, t, 0).draws.reverse();
