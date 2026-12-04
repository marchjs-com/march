// The grade (march/video/pro/color/grade): a node graph stored on a clip as ONE effect `{ id: "grade", params }`.
// Nodes: input, output, corrector (serial), parallel (weighted average of its inputs), layer (top over bottom with a
// blend mode and opacity). The same compiled program drives `evaluate` (one pixel), `applyToImageData` (typed-array
// fast path, 1024-entry curve tables, no per-pixel allocation), `bakeGrade` (a 33³ LUT) and `toGLSL` (the whole
// graph as ONE WebGL2 fragment shader, a function per node, same math and order).
//
// Corrector math on linear floats, per channel c, in this order (W = wheel channel + wheel master, neutral 0):
//   white balance  c *= (1 + 0.2·temperature, 1 − 0.2·tint, 1 − 0.2·temperature)
//   offset         c = c + W_offset
//   lift / gain    c = G · (c + L · (1 − c))          L = W_lift, G = 1 + W_gain     (lift moves black, keeps white)
//   gamma          c = c^(1/Γ) for c > 0               Γ = max(0.01, 1 + W_gamma)    (Γ > 1 brightens mids)
//   contrast       c = pivot · (c / pivot)^k for c > 0 (power around the pivot: straight in log, keeps the pivot)
//   saturation     c = Y + (c − Y) · s                 Y = Rec.709 luma 0.2126 R + 0.7152 G + 0.0722 B
//   hue            rotation about the gray axis by `hue` degrees
//   curves         c = curve_c(curve_master(c))       monotone splines baked to 1024 entries, end points (0,0)(1,1)
//   hue-vs-hue, hue-vs-sat (HSV, periodic), lum-vs-sat (scales saturation by luma)
//   LUT            c = mix(c, lut(c), mix)
//   key            q = HSL qualifier of the node INPUT, w = power window; key = q·w (AND) or q + w − q·w (OR)
//   out            mix(input, graded, key)
//
// Pseudocode:
//   READ prop clip effects (id "grade" → graph)
//   VALIDATE graph (one input, one output, ports, no cycle, ≤ 256 nodes)
//   DERIVE program (topological order, wheels, curve tables, qualifier, window at frame, LUTs)
//   DERIVE pixel through every node (corrector | parallel | layer)
//   DERIVE qualifier key blur (box blur pre-pass, CPU path)
//   DERIVE GLSL fragment + uniforms (function per node)
//   EMIT new graph (pure edits: add, remove, connect, split)
import type { Clip, EffectRef } from "../model.ts";
import { type PowerWindow, prepareMask, windowAt, windowUniforms, WINDOW_GLSL, MAX_POLY } from "./windows.ts";
import { type Lut, type LutInterpolation, applyLut, bakeLut, lutTexture } from "./lut.ts";

export interface Wheel { r: number; g: number; b: number; master: number }
export interface Primaries {
  lift: Wheel; gamma: Wheel; gain: Wheel; offset: Wheel;
  saturation: number; contrast: number; pivot: number; temperature: number; tint: number;
  /** Hue rotation in degrees. */
  hue: number;
}
export interface CurvePoint { x: number; y: number }
export interface Curves {
  master: CurvePoint[]; r: CurvePoint[]; g: CurvePoint[]; b: CurvePoint[];
  /** x = hue 0..1, y = hue shift in turns (−0.5..0.5). */
  hueHue: CurvePoint[];
  /** x = hue 0..1, y = saturation change (−1..1, 0 = none). */
  hueSat: CurvePoint[];
  /** x = luma 0..1, y = saturation change (−1..1). */
  lumSat: CurvePoint[];
}
export interface Qualifier {
  /** Hue center, width (full) and softness in degrees. */
  hue: number; hueWidth: number; hueSoft: number;
  sat: [number, number]; satSoft: number;
  lum: [number, number]; lumSoft: number;
  invert?: boolean | undefined;
  /** Key blur radius in pixels (CPU path; the shader uses the raw key). */
  blur?: number | undefined;
}
export interface CorrectorParams {
  primaries: Primaries;
  curves: Curves;
  qualifier?: Qualifier | undefined;
  window?: PowerWindow | undefined;
  lut?: { id: string; mix?: number | undefined } | undefined;
  keyMix?: "and" | "or" | undefined;
}
export type NodeKind = "input" | "output" | "corrector" | "parallel" | "layer";
export type BlendMode = "normal" | "add" | "multiply" | "screen" | "overlay" | "softlight";
export interface GradeNode {
  id: string;
  kind: NodeKind;
  label?: string | undefined;
  enabled?: boolean | undefined;
  corrector?: CorrectorParams | undefined;
  /** Parallel: weight per input port (default 1). */
  weights?: number[] | undefined;
  /** Layer: port 0 = bottom, port 1 = top. */
  blend?: BlendMode | undefined;
  opacity?: number | undefined;
}
export interface GradeEdge { from: string; to: string; port: number }
export interface GradeGraph { version: 1; nodes: GradeNode[]; edges: GradeEdge[] }
export type Result = { ok: true; graph: GradeGraph } | { ok: false; error: string };

export const MAX_NODES = 256;
export const CURVE_SIZE = 1024;
const LR = 0.2126, LG = 0.7152, LB = 0.0722;

// ───────────────────────────── model helpers ─────────────────────────────

const wheel = (w?: Partial<Wheel>): Wheel => ({ r: 0, g: 0, b: 0, master: 0, ...w });
export type CorrectorInit = {
  primaries?: Partial<Omit<Primaries, "lift" | "gamma" | "gain" | "offset">> & { lift?: Partial<Wheel>; gamma?: Partial<Wheel>; gain?: Partial<Wheel>; offset?: Partial<Wheel> } | undefined;
  curves?: Partial<Curves> | undefined;
} & Partial<Omit<CorrectorParams, "primaries" | "curves">>;

/** Corrector params with neutral defaults (identity) and the given overrides. */
export function corrector(o: CorrectorInit = {}): CorrectorParams {
  const p = o.primaries ?? {};
  return {
    ...o,
    primaries: {
      saturation: 1, contrast: 1, pivot: 0.18, temperature: 0, tint: 0, hue: 0, ...p,
      lift: wheel(p.lift), gamma: wheel(p.gamma), gain: wheel(p.gain), offset: wheel(p.offset),
    },
    curves: { master: [], r: [], g: [], b: [], hueHue: [], hueSat: [], lumSat: [], ...o.curves },
  };
}

/** A neutral qualifier (everything selected) with overrides. */
export const qualifier = (q: Partial<Qualifier> = {}): Qualifier => ({
  hue: 0, hueWidth: 360, hueSoft: 0, sat: [0, 1], satSoft: 0, lum: [0, 1], lumSoft: 0, ...q,
});

let seq = 0;
const nid = (k: string) => `${k}${Date.now().toString(36)}${(seq++).toString(36)}`;

/** input → n serial correctors → output. */
export function createGraph(n = 1): GradeGraph {
  const nodes: GradeNode[] = [{ id: "in", kind: "input" }];
  for (let i = 1; i <= n; i++) nodes.push({ id: `n${i}`, kind: "corrector", label: String(i).padStart(2, "0"), corrector: corrector() });
  nodes.push({ id: "out", kind: "output" });
  const edges: GradeEdge[] = [];
  for (let i = 0; i < nodes.length - 1; i++) edges.push({ from: nodes[i]!.id, to: nodes[i + 1]!.id, port: 0 });
  return { version: 1, nodes, edges };
}

const find = (g: GradeGraph, id: string) => g.nodes.find((n) => n.id === id);
const ports = (k: NodeKind): number => (k === "input" ? 0 : k === "layer" ? 2 : k === "parallel" ? 64 : 1);

/** Adds a node (not connected). */
export function addNode(g: GradeGraph, node: GradeNode): Result {
  if (find(g, node.id)) return { ok: false, error: `duplicate id ${node.id}` };
  if (g.nodes.length >= MAX_NODES) return { ok: false, error: "too many nodes" };
  if ((node.kind === "input" || node.kind === "output") && g.nodes.some((n) => n.kind === node.kind)) return { ok: false, error: `only one ${node.kind}` };
  return { ok: true, graph: { ...g, nodes: [...g.nodes, node] } };
}

/** True when `to` can reach `from` downstream (so from → to would close a cycle). */
function reaches(g: GradeGraph, start: string, goal: string): boolean {
  const seen = new Set<string>(), stack = [start];
  while (stack.length) {
    const id = stack.pop()!;
    if (id === goal) return true;
    if (seen.has(id)) continue;
    seen.add(id);
    for (const e of g.edges) if (e.from === id) stack.push(e.to);
  }
  return false;
}

/** Connects from → to at `port` (replacing what was there). Refuses cycles and bad ports. */
export function connect(g: GradeGraph, from: string, to: string, port = 0): Result {
  const a = find(g, from), b = find(g, to);
  if (!a || !b) return { ok: false, error: "unknown node" };
  if (a.kind === "output" || b.kind === "input") return { ok: false, error: "bad direction" };
  if (!Number.isInteger(port) || port < 0 || port >= ports(b.kind)) return { ok: false, error: `bad port ${port}` };
  if (from === to || reaches(g, to, from)) return { ok: false, error: "cycle" };
  return { ok: true, graph: { ...g, edges: [...g.edges.filter((e) => !(e.to === to && e.port === port)), { from, to, port }] } };
}

export const disconnect = (g: GradeGraph, to: string, port = 0): GradeGraph => ({ ...g, edges: g.edges.filter((e) => !(e.to === to && e.port === port)) });

/** Removes a node; its port-0 source is wired to everything it fed. Input and output stay. */
export function removeNode(g: GradeGraph, id: string): Result {
  const n = find(g, id);
  if (!n) return { ok: false, error: "unknown node" };
  if (n.kind === "input" || n.kind === "output") return { ok: false, error: `cannot remove ${n.kind}` };
  const src = g.edges.find((e) => e.to === id && e.port === 0)?.from;
  const edges = g.edges.filter((e) => e.to !== id && e.from !== id);
  if (src) for (const e of g.edges) if (e.from === id) edges.push({ ...e, from: src });
  return { ok: true, graph: { ...g, nodes: g.nodes.filter((x) => x.id !== id), edges } };
}

/** Inserts a new corrector right after `afterId` (between it and everything it fed). */
export function insertSerial(g: GradeGraph, afterId: string, params: CorrectorParams = corrector(), id = nid("n")): Result {
  const a = find(g, afterId);
  if (!a || a.kind === "output") return { ok: false, error: "bad position" };
  if (find(g, id)) return { ok: false, error: `duplicate id ${id}` };
  if (g.nodes.length >= MAX_NODES) return { ok: false, error: "too many nodes" };
  const edges = g.edges.map((e) => (e.from === afterId ? { ...e, from: id } : e));
  edges.push({ from: afterId, to: id, port: 0 });
  return { ok: true, graph: { ...g, nodes: [...g.nodes, { id, kind: "corrector", corrector: params }], edges } };
}

/** Splits a corrector into a parallel mix (or a layer stack) of itself and a new corrector fed by the same input. */
export function split(g: GradeGraph, nodeId: string, kind: "parallel" | "layer" = "parallel"): Result {
  const n = find(g, nodeId);
  if (!n || n.kind !== "corrector") return { ok: false, error: "not a corrector" };
  if (g.nodes.length + 2 > MAX_NODES) return { ok: false, error: "too many nodes" };
  const src = g.edges.find((e) => e.to === nodeId && e.port === 0)?.from ?? g.nodes.find((x) => x.kind === "input")?.id;
  if (!src) return { ok: false, error: "no input" };
  const sib = nid("n"), mix = nid(kind === "parallel" ? "p" : "l");
  const edges = g.edges.map((e) => (e.from === nodeId ? { ...e, from: mix } : e));
  edges.push({ from: src, to: sib, port: 0 }, { from: nodeId, to: mix, port: 0 }, { from: sib, to: mix, port: 1 });
  if (!g.edges.some((e) => e.to === nodeId)) edges.push({ from: src, to: nodeId, port: 0 });
  const mixer: GradeNode = kind === "parallel" ? { id: mix, kind, weights: [1, 1] } : { id: mix, kind, blend: "normal", opacity: 1 };
  return { ok: true, graph: { ...g, nodes: [...g.nodes, { id: sib, kind: "corrector", corrector: corrector() }, mixer], edges } };
}

/** Replaces fields of a node (immutable). */
export const updateNode = (g: GradeGraph, id: string, patch: Partial<Omit<GradeNode, "id" | "kind">>): GradeGraph => ({
  ...g,
  nodes: g.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)),
});

/** Topological order from the input to the output, or an error. */
export function order(g: GradeGraph): { ok: true; ids: string[] } | { ok: false; error: string } {
  if (!g || !Array.isArray(g.nodes) || !Array.isArray(g.edges)) return { ok: false, error: "not a graph" };
  if (g.nodes.length > MAX_NODES) return { ok: false, error: "too many nodes" };
  const input = g.nodes.find((n) => n.kind === "input"), output = g.nodes.find((n) => n.kind === "output");
  if (!input || !output) return { ok: false, error: "needs one input and one output" };
  const state = new Map<string, number>(), ids: string[] = [input.id];
  state.set(input.id, 2);
  const visit = (id: string, depth: number): string | undefined => {
    const s = state.get(id);
    if (s === 2) return undefined;
    if (s === 1) return "cycle";
    if (depth > MAX_NODES || !find(g, id)) return "bad edge";
    state.set(id, 1);
    for (const e of g.edges) if (e.to === id) { const err = visit(e.from, depth + 1); if (err) return err; }
    state.set(id, 2);
    ids.push(id);
    return undefined;
  };
  const err = visit(output.id, 0);
  return err ? { ok: false, error: err } : { ok: true, ids };
}

export const validate = (g: GradeGraph): { ok: true } | { ok: false; error: string } => {
  const o = order(g);
  return o.ok ? { ok: true } : o;
};

/** The grade of a clip (its "grade" effect), if any. */
export const gradeOf = (c: Clip): GradeGraph | undefined => c.effects?.find((e) => e.id === "grade")?.params as GradeGraph | undefined;

/** Stores the grade as the clip's single "grade" effect (immutable; undefined removes it). */
export function withGrade(c: Clip, g: GradeGraph | undefined): Clip {
  const rest = (c.effects ?? []).filter((e) => e.id !== "grade");
  const fx: EffectRef[] = g ? [...rest, { id: "grade", params: g as unknown as Record<string, unknown> }] : rest;
  return { ...c, effects: fx };
}

// ───────────────────────────── curve tables ─────────────────────────────

/** Monotone cubic (Fritsch–Carlson) through sorted points, sampled to `n` entries over [0, 1]; flat outside. */
function spline(pts: CurvePoint[], n: number, ends: boolean): Float32Array {
  let p = pts.filter((q) => Number.isFinite(q.x) && Number.isFinite(q.y)).map((q) => ({ x: Math.min(1, Math.max(0, q.x)), y: q.y })).sort((a, b) => a.x - b.x);
  if (ends) {
    if (!p.length || p[0]!.x > 0) p = [{ x: 0, y: 0 }, ...p];
    if (p[p.length - 1]!.x < 1) p = [...p, { x: 1, y: 1 }];
  }
  const t = new Float32Array(n), k = p.length;
  if (!k) return t;
  const d: number[] = [], m: number[] = [];
  for (let i = 0; i < k - 1; i++) d.push((p[i + 1]!.y - p[i]!.y) / (p[i + 1]!.x - p[i]!.x || 1e-9));
  m.push(d[0] ?? 0);
  for (let i = 1; i < k - 1; i++) { const a = d[i - 1]!, b = d[i]!; m.push(a * b <= 0 ? 0 : (3 * (a + b)) / ((2 * a + b) / a + (a + 2 * b) / b)); }
  if (k > 1) m.push(d[k - 2]!);
  for (let j = 0, i = 0; j < n; j++) {
    const x = j / (n - 1);
    if (x <= p[0]!.x) { t[j] = p[0]!.y; continue; }
    if (x >= p[k - 1]!.x) { t[j] = p[k - 1]!.y; continue; }
    while (i < k - 2 && x >= p[i + 1]!.x) i++;
    const a = p[i]!, b = p[i + 1]!, h = b.x - a.x, u = (x - a.x) / h, u2 = u * u, u3 = u2 * u;
    t[j] = (2 * u3 - 3 * u2 + 1) * a.y + (u3 - 2 * u2 + u) * h * m[i]! + (-2 * u3 + 3 * u2) * b.y + (u3 - u2) * h * m[i + 1]!;
  }
  return t;
}

/** Periodic smooth table (hue curves): smoothstep between neighbours, wrapping at 1. */
function periodic(pts: CurvePoint[], n: number): Float32Array {
  const p = pts.filter((q) => Number.isFinite(q.x) && Number.isFinite(q.y)).map((q) => ({ x: q.x - Math.floor(q.x), y: q.y })).sort((a, b) => a.x - b.x);
  const t = new Float32Array(n), k = p.length;
  if (!k) return t;
  for (let j = 0; j < n; j++) {
    const x = j / n;
    let i = k - 1;
    while (i > 0 && p[i]!.x > x) i--;
    if (p[i]!.x > x) i = k - 1; // x before the first point: previous is the last one (wrapped)
    const a = p[i]!, b = p[(i + 1) % k]!;
    let span = b.x - a.x, dx = x - a.x;
    if (span <= 0) span += 1;
    if (dx < 0) dx += 1;
    const u = k === 1 ? 0 : Math.min(1, dx / span), s = u * u * (3 - 2 * u);
    t[j] = a.y + (b.y - a.y) * s;
  }
  return t;
}

const isIdentity = (pts: CurvePoint[] | undefined) => !pts || pts.every((p) => Math.abs(p.x - p.y) < 1e-9);
const isZero = (pts: CurvePoint[] | undefined) => !pts || pts.every((p) => Math.abs(p.y) < 1e-9);

/** Curve lookup: linear between table entries, slope 1 outside [0, 1] (identity stays identity). */
function crv(t: Float32Array, o: number, x: number): number {
  if (x <= 0) return t[o]! + x;
  if (x >= 1) return t[o + CURVE_SIZE - 1]! + x - 1;
  const f = x * (CURVE_SIZE - 1), i = Math.min(CURVE_SIZE - 2, Math.floor(f)), u = f - i;
  return t[o + i]! + (t[o + i + 1]! - t[o + i]!) * u;
}
function hcrv(t: Float32Array, h: number): number {
  const f = (h - Math.floor(h)) * CURVE_SIZE, i = Math.floor(f) & (CURVE_SIZE - 1), u = f - Math.floor(f);
  return t[i]! + (t[(i + 1) & (CURVE_SIZE - 1)]! - t[i]!) * u;
}
const lcrv = (t: Float32Array, x: number): number => crv(t, 0, Math.min(1, Math.max(0, x)));

// ───────────────────────────── program ─────────────────────────────

interface CC {
  wb: number[] | null; off: number[]; lift: number[]; gain: number[]; ginv: number[] | null;
  contrast: number; pivot: number; sat: number; hue: number[] | null;
  curves: Float32Array | null; hh: Float32Array | null; hs: Float32Array | null; ls: Float32Array | null;
  q: number[] | null; blur: number; win: PowerWindow | null; mask: ((x: number, y: number) => number) | null;
  lut: Lut | null; lutMix: number; or: boolean; keyBuf: Float32Array | null;
}
const K_IN = 0, K_PASS = 1, K_CORR = 2, K_PAR = 3, K_LAYER = 4;
const MODES: BlendMode[] = ["normal", "add", "multiply", "screen", "overlay", "softlight"];
interface PNode { id: string; k: number; ins: number[]; cc: CC | null; w: number[]; mode: number; opacity: number }
interface Program { nodes: PNode[]; out: number; buf: Float64Array; interp: LutInterpolation; frame: number; w: number; h: number; pi: number; useKey: boolean; record: boolean; baked?: Lut | undefined }

export interface EvalOptions {
  /** id → LUT for corrector LUT references (missing ones are skipped). */
  luts?: Record<string, Lut> | Map<string, Lut> | undefined;
  /** Frame index for tracked windows (default 0). */
  frame?: number | undefined;
  interpolation?: LutInterpolation | undefined;
}

const getLut = (l: EvalOptions["luts"], id: string): Lut | undefined => (!l ? undefined : l instanceof Map ? l.get(id) : Object.hasOwn(l, id) ? l[id] : undefined);
const num = (v: unknown, d: number): number => (typeof v === "number" && Number.isFinite(v) ? v : d);
const ws = (w: Partial<Wheel> | undefined, c: "r" | "g" | "b") => num(w?.[c], 0) + num(w?.master, 0);

function compileCorrector(p: CorrectorParams, luts: EvalOptions["luts"]): CC {
  const c = corrector(p as CorrectorInit), pr = c.primaries, cu = c.curves, ch = ["r", "g", "b"] as const;
  const T = num(pr.temperature, 0), ti = num(pr.tint, 0);
  const gam = ch.map((k) => 1 / Math.max(0.01, 1 + ws(pr.gamma, k)));
  const th = (num(pr.hue, 0) * Math.PI) / 180, co = Math.cos(th), k3 = (1 - co) / 3, s3 = Math.sqrt(1 / 3) * Math.sin(th);
  let curves: Float32Array | null = null;
  if (!(isIdentity(cu.master) && isIdentity(cu.r) && isIdentity(cu.g) && isIdentity(cu.b))) {
    curves = new Float32Array(CURVE_SIZE * 4);
    [cu.master, cu.r, cu.g, cu.b].forEach((pts, i) => curves!.set(spline(pts, CURVE_SIZE, true), i * CURVE_SIZE));
  }
  const q = c.qualifier;
  const lut = c.lut ? getLut(luts, c.lut.id) ?? null : null;
  return {
    wb: T || ti ? [1 + 0.2 * T, 1 - 0.2 * ti, 1 - 0.2 * T] : null,
    off: ch.map((k) => ws(pr.offset, k)), lift: ch.map((k) => ws(pr.lift, k)), gain: ch.map((k) => 1 + ws(pr.gain, k)),
    ginv: gam.every((x) => x === 1) ? null : gam,
    contrast: num(pr.contrast, 1), pivot: Math.max(1e-6, num(pr.pivot, 0.18)), sat: num(pr.saturation, 1),
    hue: th ? [co + k3, k3 - s3, k3 + s3, k3 + s3, co + k3, k3 - s3, k3 - s3, k3 + s3, co + k3] : null,
    curves,
    hh: isZero(cu.hueHue) ? null : periodic(cu.hueHue, CURVE_SIZE),
    hs: isZero(cu.hueSat) ? null : periodic(cu.hueSat, CURVE_SIZE),
    ls: isZero(cu.lumSat) ? null : spline(cu.lumSat, CURVE_SIZE, false),
    q: q ? [
      ((num(q.hue, 0) % 360) + 360) % 360 / 360, Math.max(0, num(q.hueWidth, 360)) / 720, Math.max(0, num(q.hueSoft, 0)) / 360,
      num(q.sat?.[0], 0), num(q.sat?.[1], 1), Math.max(0, num(q.satSoft, 0)),
      num(q.lum?.[0], 0), num(q.lum?.[1], 1), Math.max(0, num(q.lumSoft, 0)), q.invert ? 1 : 0,
    ] : null,
    blur: q ? Math.max(0, Math.min(256, num(q.blur, 0) | 0)) : 0,
    win: c.window ?? null, mask: null,
    lut, lutMix: lut ? Math.min(1, Math.max(0, num(c.lut?.mix, 1))) : 0,
    or: c.keyMix === "or", keyBuf: null,
  };
}

const EMPTY: Program = { nodes: [{ id: "in", k: K_IN, ins: [], cc: null, w: [], mode: 0, opacity: 1 }], out: 0, buf: new Float64Array(3), interp: "tetrahedral", frame: NaN, w: 0, h: 0, pi: 0, useKey: false, record: false };
const cache = new WeakMap<GradeGraph, { luts: unknown; interp: LutInterpolation; p: Program }>();

/** Compiles a graph (cached per graph object, LUT set and interpolation). Invalid graphs compile to identity. */
function compile(g: GradeGraph, o: EvalOptions = {}): Program {
  const interp = o.interpolation ?? "tetrahedral", hit = cache.get(g);
  if (hit && hit.luts === o.luts && hit.interp === interp) return hit.p;
  const ord = order(g);
  let p: Program;
  if (!ord.ok) p = { ...EMPTY, buf: new Float64Array(3), interp };
  else {
    const idx = new Map(ord.ids.map((id, i) => [id, i]));
    const nodes = ord.ids.map((id): PNode => {
      const n = find(g, id)!, edges = g.edges.filter((e) => e.to === id);
      const nport = n.kind === "parallel" ? Math.max(0, ...edges.map((e) => e.port + 1)) : ports(n.kind);
      const ins: number[] = [];
      for (let k = 0; k < nport; k++) {
        const e = edges.find((x) => x.port === k);
        if (e) ins.push(idx.get(e.from)!);
        else if (n.kind !== "parallel") ins.push(0);
      }
      const on = n.enabled !== false;
      if (n.kind === "input") return { id, k: K_IN, ins, cc: null, w: [], mode: 0, opacity: 1 };
      if (n.kind === "corrector" && on && n.corrector) return { id, k: K_CORR, ins, cc: compileCorrector(n.corrector, o.luts), w: [], mode: 0, opacity: 1 };
      if (n.kind === "parallel" && on && ins.length) {
        const ports2 = edges.map((e) => e.port).sort((a, b) => a - b);
        const raw = ports2.map((pt) => Math.max(0, num(n.weights?.[pt], 1)));
        const sum = raw.reduce((a, b) => a + b, 0);
        const insSorted = ports2.map((pt) => idx.get(edges.find((e) => e.port === pt)!.from)!);
        return { id, k: K_PAR, ins: insSorted, cc: null, w: raw.map((x) => (sum > 0 ? x / sum : 1 / raw.length)), mode: 0, opacity: 1 };
      }
      if (n.kind === "layer" && on) return { id, k: K_LAYER, ins, cc: null, w: [], mode: Math.max(0, MODES.indexOf(n.blend ?? "normal")), opacity: Math.min(1, Math.max(0, num(n.opacity, 1))) };
      return { id, k: K_PASS, ins: ins.length ? [ins[0]!] : [0], cc: null, w: [], mode: 0, opacity: 1 };
    });
    p = { nodes, out: nodes.length - 1, buf: new Float64Array(nodes.length * 3), interp, frame: NaN, w: 0, h: 0, pi: 0, useKey: false, record: false };
  }
  cache.set(g, { luts: o.luts, interp, p });
  return p;
}

/** Resolves tracked windows for a frame and frame size (cached). */
function prepare(p: Program, frame: number, w: number, h: number, windows = true): void {
  if (p.frame === frame && p.w === w && p.h === h && windows) return;
  p.frame = windows ? frame : NaN; p.w = w; p.h = h;
  for (const n of p.nodes) if (n.cc) n.cc.mask = n.cc.win && windows ? prepareMask(windowAt(n.cc.win, frame), w, h) : null;
}

const sm = (e0: number, e1: number, x: number) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
const range = (v: number, lo: number, hi: number, s: number) => (s > 0 ? sm(lo - s, lo, v) * (1 - sm(hi, hi + s, v)) : v >= lo && v <= hi ? 1 : 0);
const HSV = new Float64Array(3), TMP = new Float64Array(3);

function rgb2hsv(r: number, g: number, b: number): void {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d > 0) {
    if (mx === r) h = (g - b) / d; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
    h /= 6;
    if (h < 0) h += 1;
  }
  HSV[0] = h; HSV[1] = mx > 0 ? d / mx : 0; HSV[2] = mx;
}
function hsv2rgb(h: number, s: number, v: number, o: Float64Array, at: number): void {
  const h6 = (h - Math.floor(h)) * 6, i = Math.min(5, Math.floor(h6)), f = h6 - i;
  const p = v * (1 - s), q = v * (1 - s * f), t = v * (1 - s * (1 - f));
  const r = i === 0 || i === 5 ? v : i === 1 ? q : i === 4 ? t : p;
  const g = i === 1 || i === 2 ? v : i === 0 ? t : i === 3 ? q : p;
  const b = i === 3 || i === 4 ? v : i === 2 ? t : i === 5 ? q : p;
  o[at] = r; o[at + 1] = g; o[at + 2] = b;
}

/** Qualifier key of a pixel (0..1). */
function qualKey(q: number[], r: number, g: number, b: number): number {
  rgb2hsv(r, g, b);
  let d = Math.abs(HSV[0]! - q[0]!);
  if (d > 0.5) d = 1 - d;
  const hk = q[2]! > 0 ? 1 - sm(q[1]!, q[1]! + q[2]!, d) : d <= q[1]! ? 1 : 0;
  const k = hk * range(HSV[1]!, q[3]!, q[4]!, q[5]!) * range(LR * r + LG * g + LB * b, q[6]!, q[7]!, q[8]!);
  return q[9] ? 1 - k : k;
}

function corr(p: Program, c: CC, v: Float64Array, s: number, o: number, x: number, y: number): void {
  const sr = v[s]!, sg = v[s + 1]!, sb = v[s + 2]!;
  let r = sr, g = sg, b = sb;
  if (c.wb) { r *= c.wb[0]!; g *= c.wb[1]!; b *= c.wb[2]!; }
  r += c.off[0]!; g += c.off[1]!; b += c.off[2]!;
  r = c.gain[0]! * (r + c.lift[0]! * (1 - r)); g = c.gain[1]! * (g + c.lift[1]! * (1 - g)); b = c.gain[2]! * (b + c.lift[2]! * (1 - b));
  if (c.ginv) { if (r > 0) r = r ** c.ginv[0]!; if (g > 0) g = g ** c.ginv[1]!; if (b > 0) b = b ** c.ginv[2]!; }
  if (c.contrast !== 1) {
    const k = c.contrast, pv = c.pivot;
    if (r > 0) r = pv * (r / pv) ** k; if (g > 0) g = pv * (g / pv) ** k; if (b > 0) b = pv * (b / pv) ** k;
  }
  if (c.sat !== 1) { const L = LR * r + LG * g + LB * b; r = L + (r - L) * c.sat; g = L + (g - L) * c.sat; b = L + (b - L) * c.sat; }
  if (c.hue) { const m = c.hue, a = r, d = g; r = m[0]! * a + m[1]! * d + m[2]! * b; g = m[3]! * a + m[4]! * d + m[5]! * b; b = m[6]! * a + m[7]! * d + m[8]! * b; }
  if (c.curves) { const t = c.curves; r = crv(t, CURVE_SIZE, crv(t, 0, r)); g = crv(t, 2 * CURVE_SIZE, crv(t, 0, g)); b = crv(t, 3 * CURVE_SIZE, crv(t, 0, b)); }
  if (c.hh || c.hs) {
    rgb2hsv(r, g, b);
    const h = HSV[0]!;
    hsv2rgb(c.hh ? h + hcrv(c.hh, h) : h, c.hs ? HSV[1]! * Math.max(0, 1 + hcrv(c.hs, h)) : HSV[1]!, HSV[2]!, TMP, 0);
    r = TMP[0]!; g = TMP[1]!; b = TMP[2]!;
  }
  if (c.ls) { const L = LR * r + LG * g + LB * b, k = Math.max(0, 1 + lcrv(c.ls, L)); r = L + (r - L) * k; g = L + (g - L) * k; b = L + (b - L) * k; }
  if (c.lut) { applyLut(c.lut, r, g, b, TMP, p.interp); const m = c.lutMix; r += (TMP[0]! - r) * m; g += (TMP[1]! - g) * m; b += (TMP[2]! - b) * m; }
  let k = 1;
  if (c.q) {
    const qk = p.useKey && c.keyBuf ? c.keyBuf[p.pi]! : qualKey(c.q, sr, sg, sb);
    if (p.record && c.keyBuf) c.keyBuf[p.pi] = qk;
    k = qk;
  }
  if (c.mask) { const w = c.mask(x, y); k = c.q ? (c.or ? k + w - k * w : k * w) : w; }
  v[o] = sr + (r - sr) * k; v[o + 1] = sg + (g - sg) * k; v[o + 2] = sb + (b - sb) * k;
}

function blend(m: number, a: number, b: number): number {
  switch (m) {
    case 1: return a + b;
    case 2: return a * b;
    case 3: return a + b - a * b;
    case 4: return a < 0.5 ? 2 * a * b : 1 - 2 * (1 - a) * (1 - b);
    case 5: return (1 - 2 * b) * a * a + 2 * b * a;
    default: return b;
  }
}

function run(p: Program, r: number, g: number, b: number, x: number, y: number): number {
  const v = p.buf, ns = p.nodes;
  for (let i = 0; i < ns.length; i++) {
    const n = ns[i]!, o = i * 3;
    if (n.k === K_IN) { v[o] = r; v[o + 1] = g; v[o + 2] = b; }
    else if (n.k === K_CORR) corr(p, n.cc!, v, n.ins[0]! * 3, o, x, y);
    else if (n.k === K_PAR) {
      let R = 0, G = 0, B = 0;
      for (let j = 0; j < n.ins.length; j++) { const s = n.ins[j]! * 3, w = n.w[j]!; R += v[s]! * w; G += v[s + 1]! * w; B += v[s + 2]! * w; }
      v[o] = R; v[o + 1] = G; v[o + 2] = B;
    } else if (n.k === K_LAYER) {
      const s = n.ins[0]! * 3, t = n.ins[1]! * 3, a = n.opacity;
      for (let c = 0; c < 3; c++) { const lo = v[s + c]!; v[o + c] = lo + (blend(n.mode, lo, v[t + c]!) - lo) * a; }
    } else { const s = n.ins[0]! * 3; v[o] = v[s]!; v[o + 1] = v[s + 1]!; v[o + 2] = v[s + 2]!; }
  }
  return p.out * 3;
}

export interface PixelOptions extends EvalOptions {
  /** Frame size for windows; x and y are pixels of it (default 1×1: x, y are frame fractions). */
  width?: number | undefined;
  height?: number | undefined;
}

/** One pixel through the graph (linear floats). */
export function evaluate(g: GradeGraph, r: number, g2: number, b: number, x = 0.5, y = 0.5, o: PixelOptions = {}): [number, number, number] {
  const p = compile(g, o);
  prepare(p, o.frame ?? 0, o.width ?? 1, o.height ?? 1);
  p.useKey = p.record = false;
  const at = run(p, r, g2, b, x, y);
  return [p.buf[at]!, p.buf[at + 1]!, p.buf[at + 2]!];
}

// sRGB tables for 8-bit input/output.
let DEC: Float32Array | undefined, ENC: Uint8Array | undefined;
const ENC_N = 16384;
function tables(): [Float32Array, Uint8Array] {
  if (!DEC || !ENC) {
    DEC = new Float32Array(256);
    for (let i = 0; i < 256; i++) { const v = i / 255; DEC[i] = v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }
    ENC = new Uint8Array(ENC_N);
    for (let i = 0; i < ENC_N; i++) { const v = i / (ENC_N - 1); ENC[i] = Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)); }
  }
  return [DEC, ENC];
}

function boxBlur(a: Float32Array, w: number, h: number, rad: number): void {
  const t = new Float32Array(Math.max(w, h)), d = 2 * rad + 1;
  for (let pass = 0; pass < 2; pass++) {
    const len = pass ? h : w, lines = pass ? w : h, step = pass ? w : 1, lineStep = pass ? 1 : w;
    for (let l = 0; l < lines; l++) {
      const base = l * lineStep;
      let s = 0;
      for (let i = -rad; i <= rad; i++) s += a[base + Math.min(len - 1, Math.max(0, i)) * step]!;
      for (let i = 0; i < len; i++) {
        t[i] = s / d;
        s += a[base + Math.min(len - 1, i + rad + 1) * step]! - a[base + Math.max(0, i - rad) * step]!;
      }
      for (let i = 0; i < len; i++) a[base + i * step] = t[i]!;
    }
  }
}

export interface ImageLike { data: Uint8ClampedArray | Float32Array; width: number; height: number }
export interface ImageOptions extends EvalOptions {
  /** 8-bit data encoding (default "srgb": decoded to linear, graded, encoded back). Float32 data is always linear. */
  input?: "srgb" | "linear" | undefined;
  /** Destination (same length); default: in place. */
  out?: Uint8ClampedArray | Float32Array | undefined;
  /** Preview speed: grade through a baked 33³ LUT (cached per graph) when no window or key blur needs pixels. */
  preview?: boolean | undefined;
}

/** Grades RGBA pixels (alpha kept). Qualifier keys with blur get a box-blurred key pre-pass. Returns the data. */
export function applyToImageData(g: GradeGraph, img: ImageLike, o: ImageOptions = {}): Uint8ClampedArray | Float32Array {
  const p = compile(g, o), { width: w, height: h, data } = img, out = o.out ?? data, isF = data instanceof Float32Array;
  prepare(p, o.frame ?? 0, w, h);
  const [DEC, ENC] = tables(), srgb = !isF && o.input !== "linear", N = w * h, buf = p.buf;
  const read = (i: number, c: number) => (isF ? data[i + c]! : srgb ? DEC[data[i + c]!]! : data[i + c]! / 255);
  const blurred = p.nodes.filter((n) => n.cc && n.cc.q && n.cc.blur > 0).map((n) => n.cc!);
  p.useKey = p.record = false;
  if (o.preview && !blurred.length && !p.nodes.some((n) => n.cc?.win)) {
    const lut = (p.baked ??= bakeGrade(g, 33, o));
    prepare(p, o.frame ?? 0, w, h);
    const t = TMP;
    for (let i = 0; i < N * 4; i += 4) {
      if (isF) applyLut(lut, data[i]!, data[i + 1]!, data[i + 2]!, t, "tetrahedral");
      else if (srgb) applyLut(lut, DEC[data[i]!]!, DEC[data[i + 1]!]!, DEC[data[i + 2]!]!, t, "tetrahedral");
      else applyLut(lut, data[i]! / 255, data[i + 1]! / 255, data[i + 2]! / 255, t, "tetrahedral");
      if (out instanceof Float32Array) { out[i] = t[0]!; out[i + 1] = t[1]!; out[i + 2] = t[2]!; out[i + 3] = data[i + 3]!; continue; }
      for (let c = 0; c < 3; c++) { const v = Math.min(1, Math.max(0, t[c]!)); out[i + c] = srgb ? ENC[Math.round(v * (ENC_N - 1))]! : Math.round(v * 255); }
      out[i + 3] = isF ? Math.round(Math.min(1, Math.max(0, data[i + 3]!)) * 255) : data[i + 3]!;
    }
    return out;
  }
  if (blurred.length) {
    for (const c of blurred) c.keyBuf = new Float32Array(N);
    p.record = true;
    for (let y = 0, pi = 0; y < h; y++) for (let x = 0; x < w; x++, pi++) { const i = pi * 4; p.pi = pi; run(p, read(i, 0), read(i, 1), read(i, 2), x + 0.5, y + 0.5); }
    p.record = false;
    for (const c of blurred) boxBlur(c.keyBuf!, w, h, c.blur);
    p.useKey = true;
  }
  for (let y = 0, pi = 0; y < h; y++)
    for (let x = 0; x < w; x++, pi++) {
      const i = pi * 4;
      p.pi = pi;
      const at = isF ? run(p, data[i]!, data[i + 1]!, data[i + 2]!, x + 0.5, y + 0.5)
        : srgb ? run(p, DEC[data[i]!]!, DEC[data[i + 1]!]!, DEC[data[i + 2]!]!, x + 0.5, y + 0.5)
        : run(p, data[i]! / 255, data[i + 1]! / 255, data[i + 2]! / 255, x + 0.5, y + 0.5);
      if (out instanceof Float32Array) { out[i] = buf[at]!; out[i + 1] = buf[at + 1]!; out[i + 2] = buf[at + 2]!; out[i + 3] = data[i + 3]!; continue; }
      for (let c = 0; c < 3; c++) {
        const v = Math.min(1, Math.max(0, buf[at + c]!));
        out[i + c] = srgb ? ENC[Math.round(v * (ENC_N - 1))]! : Math.round(v * 255);
      }
      out[i + 3] = isF ? Math.round(Math.min(1, Math.max(0, data[i + 3]!)) * 255) : data[i + 3]!;
    }
  p.useKey = false;
  for (const c of blurred) c.keyBuf = null;
  return out;
}

/** Bakes the graph's color transform into a LUT (windows are spatial and left out; qualifiers stay). */
export function bakeGrade(g: GradeGraph, size = 33, o: EvalOptions = {}): Lut {
  const p = compile(g, o);
  prepare(p, 0, 1, 1, false);
  p.useKey = p.record = false;
  const lut = bakeLut((r, gg, b, out) => { const at = run(p, r, gg, b, 0, 0); out[0] = p.buf[at]!; out[1] = p.buf[at + 1]!; out[2] = p.buf[at + 2]!; }, size);
  p.frame = NaN;
  return lut;
}

// ───────────────────────────── GLSL ─────────────────────────────

export interface TextureData { data: Float32Array; width: number; height: number; depth?: number | undefined; internalFormat: string; format: string; type: "FLOAT" }
export interface Uniform { type: string; value: number | number[] | TextureData }
export interface GLSLProgram { vertex: string; fragment: string; uniforms: Record<string, Uniform>; builtins: string[] }

const f = (x: number) => (Number.isInteger(x) ? x.toFixed(1) : String(x));
const GLSL_TYPE: Record<string, string> = { "vec2[]": "vec2", "float[]": "float", sampler2D: "highp sampler2D", sampler3D: "highp sampler3D" };

const LIB = `
const vec3 LUMA = vec3(${LR}, ${LG}, ${LB});
vec3 g_pow(vec3 c, vec3 e) { return vec3(c.r > 0.0 ? pow(c.r, e.r) : c.r, c.g > 0.0 ? pow(c.g, e.g) : c.g, c.b > 0.0 ? pow(c.b, e.b) : c.b); }
vec3 g_contrast(vec3 c, float k, float p) { return vec3(c.r > 0.0 ? p * pow(c.r / p, k) : c.r, c.g > 0.0 ? p * pow(c.g / p, k) : c.g, c.b > 0.0 ? p * pow(c.b / p, k) : c.b); }
vec3 g_sat(vec3 c, float s) { float L = dot(c, LUMA); return L + (c - L) * s; }
vec3 g_rgb2hsv(vec3 c) {
  float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)), d = mx - mn, h = 0.0;
  if (d > 0.0) {
    if (mx == c.r) h = (c.g - c.b) / d; else if (mx == c.g) h = (c.b - c.r) / d + 2.0; else h = (c.r - c.g) / d + 4.0;
    h /= 6.0; if (h < 0.0) h += 1.0;
  }
  return vec3(h, mx > 0.0 ? d / mx : 0.0, mx);
}
vec3 g_hsv2rgb(float h, float s, float v) {
  float h6 = fract(h) * 6.0; float i = min(5.0, floor(h6)); float f = h6 - i;
  float p = v * (1.0 - s), q = v * (1.0 - s * f), t = v * (1.0 - s * (1.0 - f));
  if (i < 0.5) return vec3(v, t, p); if (i < 1.5) return vec3(q, v, p); if (i < 2.5) return vec3(p, v, t);
  if (i < 3.5) return vec3(p, q, v); if (i < 4.5) return vec3(t, p, v); return vec3(v, p, q);
}
float g_range(float v, float lo, float hi, float s) { return s > 0.0 ? smoothstep(lo - s, lo, v) * (1.0 - smoothstep(hi, hi + s, v)) : (v >= lo && v <= hi ? 1.0 : 0.0); }
float g_qual(vec3 s, vec4 qh, vec3 qs, vec4 ql) {
  vec3 hsv = g_rgb2hsv(s);
  float d = abs(hsv.x - qh.x); if (d > 0.5) d = 1.0 - d;
  float hk = qh.z > 0.0 ? 1.0 - smoothstep(qh.y, qh.y + qh.z, d) : (d <= qh.y ? 1.0 : 0.0);
  float k = hk * g_range(hsv.y, qs.x, qs.y, qs.z) * g_range(dot(s, LUMA), ql.x, ql.y, ql.z);
  return ql.w > 0.5 ? 1.0 - k : k;
}
float g_blend(int m, float a, float b) {
  if (m == 1) return a + b; if (m == 2) return a * b; if (m == 3) return a + b - a * b;
  if (m == 4) return a < 0.5 ? 2.0 * a * b : 1.0 - 2.0 * (1.0 - a) * (1.0 - b);
  if (m == 5) return (1.0 - 2.0 * b) * a * a + 2.0 * b * a;
  return b;
}
vec3 g_lut(highp sampler3D t, vec3 c, vec3 mn, vec3 mx, float n) { vec3 u = clamp((c - mn) / (mx - mn), 0.0, 1.0); return texture(t, (u * (n - 1.0) + 0.5) / n).rgb; }
`;
const CURVE_LIB = `
float g_crv(int row, float x) {
  if (x <= 0.0) return texelFetch(u_curves, ivec2(0, row), 0).r + x;
  if (x >= 1.0) return texelFetch(u_curves, ivec2(${CURVE_SIZE - 1}, row), 0).r + x - 1.0;
  float f = x * ${f(CURVE_SIZE - 1)}; int i = min(int(f), ${CURVE_SIZE - 2}); float u = f - float(i);
  return mix(texelFetch(u_curves, ivec2(i, row), 0).r, texelFetch(u_curves, ivec2(i + 1, row), 0).r, u);
}
float g_hcrv(int row, float h) {
  float f = fract(h) * ${f(CURVE_SIZE)}; int i = int(floor(f)) & ${CURVE_SIZE - 1}; float u = fract(f);
  return mix(texelFetch(u_curves, ivec2(i, row), 0).r, texelFetch(u_curves, ivec2((i + 1) & ${CURVE_SIZE - 1}, row), 0).r, u);
}
float g_lcrv(int row, float x) { return g_crv(row, clamp(x, 0.0, 1.0)); }
`;

export const VERTEX_GLSL = `#version 300 es
out vec2 v_uv;
void main() { vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); v_uv = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }
`;

/**
 * Compiles the whole graph to ONE WebGL2 fragment shader: a function `node_<i>` per node (in topological order),
 * same math and order as `evaluate`. Host binds the builtins: u_image (sampler2D, uploaded without FLIP_Y so
 * v_uv.y = 0 is the top row) and u_resolution (vec2, pixels). LUTs are 3D textures (1D ones are resampled), with
 * hardware trilinear filtering; curves live in one R32F texture `u_curves` (1024 × rows, read with texelFetch).
 * Key blur is CPU-only. Windows are resolved at `frame`; re-run or update the window uniforms per frame.
 */
export function toGLSL(g: GradeGraph, o: EvalOptions = {}): GLSLProgram {
  const p = compile(g, o), uniforms: Record<string, Uniform> = {}, decl: string[] = [], fns: string[] = [], main: string[] = [];
  const U = (name: string, type: string, value: Uniform["value"], count?: number) => {
    uniforms[name] = { type, value };
    decl.push(`uniform ${GLSL_TYPE[type] ?? type} ${name}${count ? `[${count}]` : ""};`);
  };
  const rows: Float32Array[] = [];
  const row = (t: Float32Array) => (rows.push(t), rows.length - 1);
  let windows = false;
  p.nodes.forEach((n, i) => {
    const id = n.id.replace(/[^\w-]/g, "_"), u = `u${i}`;
    if (n.k === K_IN) { fns.push(`// node ${id} (input)\nvec3 node_${i}(vec3 c, vec2 px) { return c; }`); main.push(`  vec3 n${i} = node_${i}(src.rgb, px);`); return; }
    if (n.k === K_PAR) {
      U(`${u}_w`, "float[]", n.w, n.w.length);
      const args = n.ins.map((_, j) => `vec3 a${j}`).join(", ");
      fns.push(`// node ${id} (parallel)\nvec3 node_${i}(${args}, vec2 px) { return ${n.ins.map((_, j) => `a${j} * ${u}_w[${j}]`).join(" + ")}; }`);
      main.push(`  vec3 n${i} = node_${i}(${n.ins.map((s) => `n${s}`).join(", ")}, px);`);
      return;
    }
    if (n.k === K_LAYER) {
      U(`${u}_mode`, "int", n.mode); U(`${u}_opacity`, "float", n.opacity);
      fns.push(`// node ${id} (layer)\nvec3 node_${i}(vec3 lo, vec3 hi, vec2 px) { vec3 b = vec3(g_blend(${u}_mode, lo.r, hi.r), g_blend(${u}_mode, lo.g, hi.g), g_blend(${u}_mode, lo.b, hi.b)); return lo + (b - lo) * ${u}_opacity; }`);
      main.push(`  vec3 n${i} = node_${i}(n${n.ins[0]}, n${n.ins[1]}, px);`);
      return;
    }
    main.push(`  vec3 n${i} = node_${i}(n${n.ins[0]}, px);`);
    if (n.k === K_PASS) { fns.push(`// node ${id} (pass)\nvec3 node_${i}(vec3 c, vec2 px) { return c; }`); return; }
    const c = n.cc!, b: string[] = ["vec3 s = c;"];
    if (c.wb) { U(`${u}_wb`, "vec3", c.wb); b.push(`c *= ${u}_wb;`); }
    U(`${u}_off`, "vec3", c.off); U(`${u}_lift`, "vec3", c.lift); U(`${u}_gain`, "vec3", c.gain);
    b.push(`c += ${u}_off;`, `c = ${u}_gain * (c + ${u}_lift * (1.0 - c));`);
    if (c.ginv) { U(`${u}_ginv`, "vec3", c.ginv); b.push(`c = g_pow(c, ${u}_ginv);`); }
    if (c.contrast !== 1) { U(`${u}_contrast`, "vec2", [c.contrast, c.pivot]); b.push(`c = g_contrast(c, ${u}_contrast.x, ${u}_contrast.y);`); }
    if (c.sat !== 1) { U(`${u}_sat`, "float", c.sat); b.push(`c = g_sat(c, ${u}_sat);`); }
    if (c.hue) { const m = c.hue; U(`${u}_hue`, "mat3", [m[0]!, m[3]!, m[6]!, m[1]!, m[4]!, m[7]!, m[2]!, m[5]!, m[8]!]); b.push(`c = ${u}_hue * c;`); }
    if (c.curves) {
      const r0 = row(c.curves.subarray(0, CURVE_SIZE));
      for (let k = 1; k < 4; k++) row(c.curves.subarray(k * CURVE_SIZE, (k + 1) * CURVE_SIZE));
      b.push(`c = vec3(g_crv(${r0 + 1}, g_crv(${r0}, c.r)), g_crv(${r0 + 2}, g_crv(${r0}, c.g)), g_crv(${r0 + 3}, g_crv(${r0}, c.b)));`);
    }
    if (c.hh || c.hs) {
      const hh = c.hh ? `hsv.x + g_hcrv(${row(c.hh)}, hsv.x)` : "hsv.x", hs = c.hs ? `hsv.y * max(0.0, 1.0 + g_hcrv(${row(c.hs)}, hsv.x))` : "hsv.y";
      b.push(`{ vec3 hsv = g_rgb2hsv(c); c = g_hsv2rgb(${hh}, ${hs}, hsv.z); }`);
    }
    if (c.ls) b.push(`c = g_sat(c, max(0.0, 1.0 + g_lcrv(${row(c.ls)}, dot(c, LUMA))));`);
    if (c.lut) {
      const t = lutTexture(c.lut);
      U(`${u}_lut`, "sampler3D", { data: t.data, width: t.width, height: t.height, depth: t.depth, internalFormat: t.internalFormat, format: t.format, type: "FLOAT" });
      U(`${u}_lutDomain`, "mat3", [...c.lut.domainMin, ...c.lut.domainMax, t.width, c.lutMix, 0]);
      b.push(`c = mix(c, g_lut(${u}_lut, c, ${u}_lutDomain[0], ${u}_lutDomain[1], ${u}_lutDomain[2].x), ${u}_lutDomain[2].y);`);
    }
    b.push("float k = 1.0;");
    if (c.q) {
      const q = c.q;
      U(`${u}_qh`, "vec4", [q[0]!, q[1]!, q[2]!, 0]); U(`${u}_qs`, "vec3", [q[3]!, q[4]!, q[5]!]); U(`${u}_ql`, "vec4", [q[6]!, q[7]!, q[8]!, q[9]!]);
      b.push(`k = g_qual(s, ${u}_qh, ${u}_qs, ${u}_ql);`);
    }
    if (c.win) {
      windows = true;
      const wu = windowUniforms(windowAt(c.win, o.frame ?? 0), `${u}_w`);
      for (const [name, x] of Object.entries(wu)) U(name, x.type, x.value, x.type === "vec2[]" ? MAX_POLY : undefined);
      const call = `pw_mask(px, u_resolution, ${u}_w_shape, ${u}_w_tr, ${u}_w_sr, ${u}_w_inv, ${u}_w_pts, ${u}_w_n)`;
      b.push(c.q ? `{ float w = ${call}; k = ${c.or ? "k + w - k * w" : "k * w"}; }` : `k = ${call};`);
    }
    b.push("return mix(s, c, k);");
    fns.push(`// node ${id} (corrector)\nvec3 node_${i}(vec3 c, vec2 px) {\n  ${b.join("\n  ")}\n}`);
  });
  if (rows.length) {
    const data = new Float32Array(rows.length * CURVE_SIZE);
    rows.forEach((r, k) => data.set(r, k * CURVE_SIZE));
    U("u_curves", "sampler2D", { data, width: CURVE_SIZE, height: rows.length, internalFormat: "R32F", format: "RED", type: "FLOAT" });
  }
  const fragment = `#version 300 es
precision highp float;
precision highp int;
in vec2 v_uv;
out vec4 outColor;
uniform highp sampler2D u_image;
uniform vec2 u_resolution;
${decl.join("\n")}
${LIB}${rows.length ? CURVE_LIB : ""}${windows ? WINDOW_GLSL : ""}
${fns.join("\n")}
void main() {
  vec4 src = texture(u_image, v_uv);
  vec2 px = v_uv * u_resolution;
${main.join("\n")}
  outColor = vec4(n${p.out}, src.a);
}
`;
  return { vertex: VERTEX_GLSL, fragment, uniforms, builtins: ["u_image", "u_resolution"] };
}
