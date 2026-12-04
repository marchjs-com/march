// Warp: a bicubic Bezier control mesh (default one patch = 4×4 control points; splits 3×3 / 4×4 / 5×5 / custom keep the
// current shape exactly) and the preset styles (arc, arch, bulge, shell, flag, wave, fish, rise, fisheye, inflate,
// squeeze, twist) with bend / horizontal / vertical distortion. Rendering subdivides the surface into small triangles
// and maps each by inverse sampling (resample.ts › renderMesh). `warpPreset` is shared with text warp.

import type { WarpStyle } from "../text-model.ts";
import { TiledRaster, type Rect } from "../tiles.ts";
import { apply, type Mat3, type Pt } from "./matrix.ts";
import { gridMesh, renderMesh, type ResampleMethod } from "./resample.ts";

export type { WarpStyle };
/** The warp presets (arc, arch, bulge, shells, flag, wave, fish, rise and more) with their labels. */
export const WARP_STYLES: { value: WarpStyle; label: string }[] = [
  { value: "none", label: "None" }, { value: "arc", label: "Arc" }, { value: "arc-lower", label: "Arc Lower" }, { value: "arc-upper", label: "Arc Upper" },
  { value: "arch", label: "Arch" }, { value: "bulge", label: "Bulge" }, { value: "shell-lower", label: "Shell Lower" }, { value: "shell-upper", label: "Shell Upper" },
  { value: "flag", label: "Flag" }, { value: "wave", label: "Wave" }, { value: "fish", label: "Fish" }, { value: "rise", label: "Rise" },
  { value: "fisheye", label: "Fisheye" }, { value: "inflate", label: "Inflate" }, { value: "squeeze", label: "Squeeze" }, { value: "twist", label: "Twist" },
];

/**
 * A preset warp as a map of normalized coordinates (x, y in −1…1 across the box, y down) to warped normalized
 * coordinates. `bend`, `h` and `v` are percentages (−100…100). Every style is the identity at bend 0 and h = v = 0.
 */
export function warpPreset(style: WarpStyle, bend: number, h = 0, v = 0): (x: number, y: number) => Pt {
  const b = Math.max(-1, Math.min(1, bend / 100)), hd = Math.max(-1, Math.min(1, h / 100)), vd = Math.max(-1, Math.min(1, v / 100));
  const PI = Math.PI;
  const base = (x: number, y: number): Pt => {
    if (!b) return [x, y];
    switch (style) {
      case "arc": {
        // text set on a circle: the middle line keeps its length, bend 100 % = a half circle
        const k = (b * PI) / 2, c = 1 / k, rho = c - y, phi = x * k;
        return [rho * Math.sin(phi), c - rho * Math.cos(phi)];
      }
      case "arc-lower": return [x, y - b * 0.5 * (1 - x * x) * (1 + y)];
      case "arc-upper": return [x, y - b * 0.5 * (1 - x * x) * (1 - y)];
      case "arch": { const lift = b * 0.5 * (1 - x * x); return [x * (1 + b * 0.15 * (1 - y)), y - lift]; }
      case "bulge": return [x, y * (1 + b * 0.5 * (1 - x * x))];
      case "shell-lower": return [x, y + b * 0.5 * x * x * (1 + y) * -0.5 + b * 0.25 * (1 + y) * (1 - x * x)];
      case "shell-upper": return [x, y + b * 0.5 * x * x * (1 - y) * 0.5 - b * 0.25 * (1 - y) * (1 - x * x)];
      case "flag": return [x, y - b * 0.25 * Math.sin(PI * x)];
      case "wave": return [x, y - b * 0.25 * Math.sin(PI * x + (y * PI) / 2)];
      case "fish": return [x, y * (1 + b * 0.5 * Math.cos((PI * (x + 0.3)) / 2.6)) - b * 0.15 * Math.sin(PI * x)];
      case "rise": return [x, y - b * 0.4 * Math.sin((PI * x) / 2) - b * 0.1 * x * y];
      case "fisheye": { const r2 = Math.min(1, x * x + y * y), k = 1 + b * 0.5 * (1 - r2); return [x * k, y * k]; }
      case "inflate": return [x * (1 + b * 0.5 * (1 - y * y)), y * (1 + b * 0.5 * (1 - x * x))];
      case "squeeze": return [x * (1 - b * 0.5 * (1 - y * y)), y * (1 + b * 0.5 * (1 - x * x) * 0.5)];
      case "twist": { const r = Math.min(1, Math.hypot(x, y) / Math.SQRT2), a = b * (PI / 2) * (1 - r), c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; }
      default: return [x, y];
    }
  };
  return (x, y) => {
    let [X, Y] = base(x, y);
    // horizontal distortion: one side taller (perspective along x); vertical: top or bottom wider
    if (hd) { const k = 1 + hd * 0.5 * X; Y *= k; X += hd * 0.25 * (1 - X * X); }
    if (vd) { const k = 1 + vd * 0.5 * Y; X *= k; Y += vd * 0.25 * (1 - Y * Y); }
    return [X, Y];
  };
}

/** A preset map in document coordinates over a box (vertical: the style runs top to bottom). */
export function presetMap(r: Rect, style: WarpStyle, bend: number, h = 0, v = 0, vertical = false): (x: number, y: number) => Pt {
  const f = warpPreset(style, bend, h, v), cx = r.x + r.w / 2, cy = r.y + r.h / 2, hw = r.w / 2 || 1, hh = r.h / 2 || 1;
  return (x, y) => {
    const nx = (x - cx) / hw, ny = (y - cy) / hh;
    if (vertical) { const [a, b] = f(ny, -nx); return [cx - b * hw, cy + a * hh]; }
    const [a, b] = f(nx, ny);
    return [cx + a * hw, cy + b * hh];
  };
}

// ——— Bezier mesh ———

/** A warp mesh: `cols` × `rows` bicubic patches, (3·cols + 1) × (3·rows + 1) control points (x, y pairs) over `rect`. */
export interface WarpMesh { rect: Rect; cols: number; rows: number; points: number[] }

const bern = (t: number): [number, number, number, number] => { const u = 1 - t; return [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; };
const bernD = (t: number): [number, number, number, number] => { const u = 1 - t; return [-3 * u * u, 3 * u * u - 6 * u * t, 6 * u * t - 3 * t * t, 3 * t * t]; };

/** Mesh point, ∂/∂u, ∂/∂v and ∂²/∂u∂v at normalized (u, v); `su` / `sv` < 0 take the patch before a patch border. */
export function evalMesh(m: WarpMesh, u: number, v: number, su = 1, sv = 1): [number, number, number, number, number, number, number, number] {
  const NU = m.cols * 3 + 1;
  const pick = (t: number, n: number, side: number): [number, number] => {
    const f = t * n;
    let i = side < 0 ? Math.ceil(f) - 1 : Math.floor(f);
    i = Math.max(0, Math.min(n - 1, i));
    return [i, f - i];
  };
  const [pi, s] = pick(u, m.cols, su), [pj, t] = pick(v, m.rows, sv);
  const bs = bern(s), bt = bern(t), ds = bernD(s), dt = bernD(t);
  const o = [0, 0, 0, 0, 0, 0, 0, 0] as [number, number, number, number, number, number, number, number];
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const k = ((pj * 3 + j) * NU + pi * 3 + i) * 2, x = m.points[k]!, y = m.points[k + 1]!;
    const w = bs[i]! * bt[j]!, wu = ds[i]! * bt[j]! * m.cols, wv = bs[i]! * dt[j]! * m.rows, wuv = ds[i]! * dt[j]! * m.cols * m.rows;
    o[0] += w * x; o[1] += w * y; o[2] += wu * x; o[3] += wu * y; o[4] += wv * x; o[5] += wv * y; o[6] += wuv * x; o[7] += wuv * y;
  }
  return o;
}

/** Build a mesh of cols × rows patches from any smooth map of normalized (u, v) (exact for Bezier sources). */
function meshFrom(rect: Rect, cols: number, rows: number, f: (u: number, v: number, su: number, sv: number) => [number, number, number, number, number, number, number, number]): WarpMesh {
  const NU = cols * 3 + 1, NV = rows * 3 + 1, pts = new Array<number>(NU * NV * 2);
  const du = 1 / cols, dv = 1 / rows;
  for (let cj = 0; cj < NV; cj++) for (let ci = 0; ci < NU; ci++) {
    const a = Math.round(ci / 3), b = Math.round(cj / 3), di = ci - 3 * a, dj = cj - 3 * b;
    const [x, y, xu, yu, xv, yv, xuv, yuv] = f(a * du, b * dv, di || 1, dj || 1);
    const k = (cj * NU + ci) * 2;
    pts[k] = x + (di * du / 3) * xu + (dj * dv / 3) * xv + (di * dj * du * dv / 9) * xuv;
    pts[k + 1] = y + (di * du / 3) * yu + (dj * dv / 3) * yv + (di * dj * du * dv / 9) * yuv;
  }
  return { rect: { ...rect }, cols, rows, points: pts };
}

/** The flat mesh over a box (no warp). */
export const identityMesh = (r: Rect, cols = 1, rows = 1): WarpMesh => meshMap(r, cols, rows, (x, y) => [x, y]);

/** A mesh approximating any map of document points (preset → custom, matrix → mesh). */
export function meshMap(r: Rect, cols: number, rows: number, map: (x: number, y: number) => Pt): WarpMesh {
  const e = 1e-4;
  return meshFrom(r, cols, rows, (u, v, su, sv) => {
    const P = (uu: number, vv: number): Pt => map(r.x + uu * r.w, r.y + vv * r.h);
    const eu = su < 0 ? -e : e, ev = sv < 0 ? -e : e;
    const p = P(u, v), pu = P(u + eu, v), pv = P(u, v + ev), puv = P(u + eu, v + ev);
    return [p[0], p[1], (pu[0] - p[0]) / eu, (pu[1] - p[1]) / eu, (pv[0] - p[0]) / ev, (pv[1] - p[1]) / ev, (puv[0] - pu[0] - pv[0] + p[0]) / (eu * ev), (puv[1] - pu[1] - pv[1] + p[1]) / (eu * ev)];
  });
}

/** A mesh through a matrix (the warp starts from the current free transform). */
export const meshFromMatrix = (r: Rect, m: Mat3, cols = 1, rows = 1): WarpMesh => meshMap(r, cols, rows, (x, y) => apply(m, x, y));

/** Change the grid (Split 3×3, 4×4, 5×5, custom) keeping the shape exactly. */
export function splitMesh(m: WarpMesh, cols: number, rows: number): WarpMesh {
  return meshFrom(m.rect, Math.max(1, Math.round(cols)), Math.max(1, Math.round(rows)), (u, v, su, sv) => evalMesh(m, u, v, su, sv));
}

/** Document point of the mesh at a source point. */
export function meshMapper(m: WarpMesh): (x: number, y: number) => Pt {
  const r = m.rect;
  return (x, y) => { const o = evalMesh(m, (x - r.x) / (r.w || 1), (y - r.y) / (r.h || 1)); return [o[0], o[1]]; };
}

/** Control points: anchors (patch corners) and handles, with their index in `points`. */
export function meshHandles(m: WarpMesh): { index: number; x: number; y: number; kind: "anchor" | "handle" | "inner" }[] {
  const NU = m.cols * 3 + 1, NV = m.rows * 3 + 1, out: { index: number; x: number; y: number; kind: "anchor" | "handle" | "inner" }[] = [];
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
    const k = j * NU + i, ai = i % 3 === 0, aj = j % 3 === 0;
    out.push({ index: k, x: m.points[k * 2]!, y: m.points[k * 2 + 1]!, kind: ai && aj ? "anchor" : ai || aj ? "handle" : "inner" });
  }
  return out;
}

/** Move one control point; an anchor carries its handles and the inner points next to it. */
export function moveMeshPoint(m: WarpMesh, index: number, x: number, y: number): WarpMesh {
  const NU = m.cols * 3 + 1, NV = m.rows * 3 + 1, pts = m.points.slice();
  const i = index % NU, j = Math.floor(index / NU);
  const dx = x - pts[index * 2]!, dy = y - pts[index * 2 + 1]!;
  if (i % 3 === 0 && j % 3 === 0) {
    for (let b = Math.max(0, j - 1); b <= Math.min(NV - 1, j + 1); b++) for (let a = Math.max(0, i - 1); a <= Math.min(NU - 1, i + 1); a++) {
      pts[(b * NU + a) * 2]! += dx; pts[(b * NU + a) * 2 + 1]! += dy;
    }
  } else { pts[index * 2] = x; pts[index * 2 + 1] = y; }
  return { ...m, points: pts };
}

/** Drag inside the mesh: the surface under (x, y) follows, falling off toward the patch's anchors. */
export function dragMeshSurface(m: WarpMesh, u: number, v: number, dx: number, dy: number): WarpMesh {
  const NU = m.cols * 3 + 1, NV = m.rows * 3 + 1, pts = m.points.slice();
  const pi = Math.min(m.cols - 1, Math.floor(u * m.cols)), pj = Math.min(m.rows - 1, Math.floor(v * m.rows));
  const s = u * m.cols - pi, t = v * m.rows - pj, bs = bern(s), bt = bern(t);
  // least-norm move of the four inner points so the surface point moves by (dx, dy)
  let wsum = 0;
  for (const j of [1, 2]) for (const i of [1, 2]) wsum += (bs[i]! * bt[j]!) ** 2;
  if (wsum < 1e-9) return m;
  for (const j of [1, 2]) for (const i of [1, 2]) {
    const w = (bs[i]! * bt[j]!) / wsum, k = ((pj * 3 + j) * NU + pi * 3 + i) * 2;
    if (pj * 3 + j < NV && pi * 3 + i < NU) { pts[k]! += dx * w; pts[k + 1]! += dy * w; }
  }
  return { ...m, points: pts };
}

/** How many cells to cut a box into for rendering (about one per 6 pixels, at most 128 per side). */
const cells = (n: number): number => Math.max(2, Math.min(128, Math.ceil(n / 6)));

/** Render a raster through a map of source document points to destination points (inverse sampled per triangle). */
export function renderWarp(src: TiledRaster, rect: Rect, map: (x: number, y: number) => Pt, opts: { method?: ResampleMethod | undefined; clip?: Rect | undefined } = {}): TiledRaster {
  const mesh = gridMesh(rect, cells(rect.w), cells(rect.h), map);
  return renderMesh(src, mesh, opts);
}

/** Warp state for an interactive session: the mesh, or a preset when one is chosen and not edited. */
export interface WarpState {
  rect: Rect;
  mesh: WarpMesh;
  preset: { style: WarpStyle; bend: number; h: number; v: number; vertical?: boolean | undefined } | null;
  /** A transform applied after the preset (the free transform made before switching to warp). */
  after: Mat3 | null;
}

/** Creates a warp session for a rectangle, with an identity mesh or one derived from a matrix. */
export function warpState(rect: Rect, m: Mat3 | null = null): WarpState {
  return { rect: { ...rect }, mesh: m ? meshFromMatrix(rect, m) : identityMesh(rect), preset: null, after: m ? m.slice() : null };
}

/** Choose a preset (the mesh follows it, so a later drag turns it into a custom warp). */
export function setWarpPreset(s: WarpState, style: WarpStyle, bend = 50, h = 0, v = 0, vertical = false): WarpState {
  const p = presetMap(s.rect, style, bend, h, v, vertical), after = s.after;
  const map = after ? (x: number, y: number): Pt => { const q = p(x, y); return apply(after, q[0], q[1]); } : p;
  return { rect: s.rect, after, preset: style === "none" ? null : { style, bend, h, v, vertical }, mesh: meshMap(s.rect, s.mesh.cols, s.mesh.rows, map) };
}

/** The document map of a warp state (presets map exactly, custom meshes through the Bezier surface). */
export function warpMap(s: WarpState): (x: number, y: number) => Pt {
  if (!s.preset) return meshMapper(s.mesh);
  const p = presetMap(s.rect, s.preset.style, s.preset.bend, s.preset.h, s.preset.v, s.preset.vertical), after = s.after;
  return after ? (x, y) => { const q = p(x, y); return apply(after, q[0], q[1]); } : p;
}
