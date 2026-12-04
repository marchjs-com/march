// Puppet warp: a triangle mesh over the layer's visible pixels (density: fewer / normal / more points, expansion grows it
// past the edges), pins that are added, moved, removed and rotated, and a deformation of the mesh by moving least
// squares (Schaefer et al. 2006). MLS was chosen over ARAP because it is closed form per vertex: O(vertices × pins), no
// matrix factorization, so a 4K layer deforms at interactive speed in plain JS. Modes: rigid (MLS rigid), normal
// (MLS similarity), distort (MLS affine). Pin rotation is carried by two satellite points per pin, so a rotated pin
// turns the mesh around it. Pin depth orders the triangles where the mesh folds over itself.

import { TiledRaster, TILE, keyTx, keyTy, type Rect } from "../tiles.ts";
import type { OverlayShape } from "../tools/tool.ts";
import { renderMesh, type ResampleMethod, type TriMesh } from "./resample.ts";

/** Mesh density. @tr Örgü sıklığı. */
export type PuppetDensity = "fewer" | "normal" | "more";
/** Rigidity of the deformation. @tr Bükülme kipi. */
export type PuppetMode = "rigid" | "normal" | "distort";

export interface PuppetOptions {
  density?: PuppetDensity | undefined;
  /** Pixels the mesh reaches past the layer's edge (may be negative). */
  expansion?: number | undefined;
  mode?: PuppetMode | undefined;
}

export interface Pin { id: string; x0: number; y0: number; x: number; y: number; /** radians */ angle: number; depth: number }

export interface PuppetMesh { verts: Float64Array; tris: Uint32Array; spacing: number; bounds: Rect }

const SPACING: Record<PuppetDensity, number> = { fewer: 40, normal: 24, more: 12 };

/** A triangle mesh over the pixels with alpha > 0 (plus `expansion`), from a grid of cells two triangles each. */
export function buildPuppetMesh(r: TiledRaster, o: PuppetOptions = {}): PuppetMesh | null {
  const tb = r.bounds();
  if (!tb) return null;
  let s = SPACING[o.density ?? "normal"];
  // keep the mesh small enough to stay interactive
  while ((tb.w / s) * (tb.h / s) > 6000) s *= 1.25;
  const exp = o.expansion ?? 2;
  const x0 = tb.x - Math.max(0, exp) - s, y0 = tb.y - Math.max(0, exp) - s;
  const cols = Math.ceil((tb.w + 2 * Math.max(0, exp) + 2 * s) / s), rows = Math.ceil((tb.h + 2 * Math.max(0, exp) + 2 * s) / s);
  // occupancy per cell straight from the tiles
  const occ = new Uint8Array(cols * rows);
  for (const [k, t] of r.tiles) {
    const bx = keyTx(k) * TILE + r.ox, by = keyTy(k) * TILE + r.oy;
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      if (t[(y * TILE + x) * 4 + 3]! <= 0) continue;
      const ci = Math.floor((bx + x - x0) / s), cj = Math.floor((by + y - y0) / s);
      if (ci >= 0 && cj >= 0 && ci < cols && cj < rows) occ[cj * cols + ci] = 1;
    }
  }
  // expansion: grow (or shrink) the occupied cells by whole cells
  const steps = Math.round(exp / s);
  let cur = occ;
  for (let n = 0; n < Math.abs(steps); n++) {
    const next = cur.slice();
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      let any = 0, all = 1;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const v = i + di >= 0 && j + dj >= 0 && i + di < cols && j + dj < rows ? cur[(j + dj) * cols + i + di]! : 0;
        any |= v; all &= v;
      }
      next[j * cols + i] = steps > 0 ? any : all;
    }
    cur = next;
  }
  const vid = new Int32Array((cols + 1) * (rows + 1)).fill(-1), verts: number[] = [], tris: number[] = [];
  const vert = (i: number, j: number): number => {
    const k = j * (cols + 1) + i;
    if (vid[k]! < 0) { vid[k] = verts.length / 2; verts.push(x0 + i * s, y0 + j * s); }
    return vid[k]!;
  };
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    if (!cur[j * cols + i]) continue;
    const a = vert(i, j), b = vert(i + 1, j), c = vert(i + 1, j + 1), d = vert(i, j + 1);
    // alternate the diagonal so the mesh bends evenly
    if ((i + j) % 2) tris.push(a, b, c, a, c, d); else tris.push(a, b, d, b, c, d);
  }
  if (!tris.length) return null;
  return { verts: Float64Array.from(verts), tris: Uint32Array.from(tris), spacing: s, bounds: tb };
}

/**
 * Moving least squares deformation of points `v` (x, y pairs) by control points p → q.
 * mode: "rigid" | "normal" (similarity) | "distort" (affine). Points on a control point land exactly on its target.
 */
export function mlsDeform(v: Float64Array, p: number[], q: number[], mode: PuppetMode, out = new Float64Array(v.length)): Float64Array {
  const n = p.length / 2;
  if (!n) { out.set(v); return out; }
  const w = new Float64Array(n);
  for (let k = 0; k < v.length; k += 2) {
    const vx = v[k]!, vy = v[k + 1]!;
    let sw = 0, px = 0, py = 0, qx = 0, qy = 0, hit = -1;
    for (let i = 0; i < n; i++) {
      const dx = p[i * 2]! - vx, dy = p[i * 2 + 1]! - vy, d2 = dx * dx + dy * dy;
      if (d2 < 1e-12) { hit = i; break; }
      const wi = 1 / d2;
      w[i] = wi; sw += wi; px += wi * p[i * 2]!; py += wi * p[i * 2 + 1]!; qx += wi * q[i * 2]!; qy += wi * q[i * 2 + 1]!;
    }
    if (hit >= 0) { out[k] = q[hit * 2]!; out[k + 1] = q[hit * 2 + 1]!; continue; }
    px /= sw; py /= sw; qx /= sw; qy /= sw;
    const ux = vx - px, uy = vy - py;
    if (n === 1) { out[k] = vx + q[0]! - p[0]!; out[k + 1] = vy + q[1]! - p[1]!; continue; }
    if (mode === "distort") {
      // affine: M = (Σ w p̂ᵀp̂)⁻¹ Σ w p̂ᵀq̂
      let a = 0, b = 0, d = 0, m00 = 0, m01 = 0, m10 = 0, m11 = 0;
      for (let i = 0; i < n; i++) {
        const hx = p[i * 2]! - px, hy = p[i * 2 + 1]! - py, gx = q[i * 2]! - qx, gy = q[i * 2 + 1]! - qy, wi = w[i]!;
        a += wi * hx * hx; b += wi * hx * hy; d += wi * hy * hy;
        m00 += wi * hx * gx; m01 += wi * hx * gy; m10 += wi * hy * gx; m11 += wi * hy * gy;
      }
      const det = a * d - b * b;
      if (Math.abs(det) < 1e-12) { out[k] = vx + qx - px; out[k + 1] = vy + qy - py; continue; }
      const i00 = d / det, i01 = -b / det, i11 = a / det;
      const r0x = ux * i00 + uy * i01, r0y = ux * i01 + uy * i11;
      out[k] = r0x * m00 + r0y * m10 + qx; out[k + 1] = r0x * m01 + r0y * m11 + qy;
      continue;
    }
    // similarity / rigid with complex numbers: z = Σ w q̂ · conj(p̂)
    let zr = 0, zi = 0, mu = 0;
    for (let i = 0; i < n; i++) {
      const hx = p[i * 2]! - px, hy = p[i * 2 + 1]! - py, gx = q[i * 2]! - qx, gy = q[i * 2 + 1]! - qy, wi = w[i]!;
      zr += wi * (gx * hx + gy * hy); zi += wi * (gy * hx - gx * hy); mu += wi * (hx * hx + hy * hy);
    }
    if (mode === "rigid") {
      const len = Math.hypot(zr, zi);
      if (len < 1e-12) { out[k] = vx + qx - px; out[k + 1] = vy + qy - py; continue; }
      zr /= len; zi /= len;
    } else { if (mu < 1e-12) { out[k] = vx + qx - px; out[k + 1] = vy + qy - py; continue; } zr /= mu; zi /= mu; }
    out[k] = ux * zr - uy * zi + qx; out[k + 1] = ux * zi + uy * zr + qy;
  }
  return out;
}

let pinSeq = 0;

/** An interactive puppet warp over one raster. */
export class PuppetWarp {
  raster: TiledRaster;
  mesh: PuppetMesh;
  pins: Pin[] = [];
  mode: PuppetMode;
  showMesh = true;
  method: ResampleMethod = "bilinear";
  activePin: string | null = null;
  private deformed: Float64Array | null = null;

  constructor(raster: TiledRaster, mesh: PuppetMesh, mode: PuppetMode = "normal") {
    this.raster = raster; this.mesh = mesh; this.mode = mode;
  }

  static create(raster: TiledRaster, o: PuppetOptions = {}): PuppetWarp | null {
    const m = buildPuppetMesh(raster, o);
    return m ? new PuppetWarp(raster, m, o.mode ?? "normal") : null;
  }

  /** Rebuild the mesh with other density / expansion (pins keep their places). */
  rebuild(o: PuppetOptions): void {
    const m = buildPuppetMesh(this.raster, o);
    if (m) { this.mesh = m; this.deformed = null; }
    if (o.mode) this.setMode(o.mode);
  }
  setMode(m: PuppetMode): void { this.mode = m; this.deformed = null; }

  /** Add a pin where the mesh is (null outside it). The new pin is the active one and on top. */
  addPin(x: number, y: number): Pin | null {
    // a pin added on a deformed mesh goes to the matching source point
    const src = this.toSource(x, y);
    if (!src) return null;
    const pin: Pin = { id: `pin${++pinSeq}`, x0: src[0], y0: src[1], x, y, angle: 0, depth: this.pins.reduce((d, p) => Math.max(d, p.depth + 1), 0) };
    this.pins.push(pin);
    this.activePin = pin.id;
    this.deformed = null;
    return pin;
  }
  movePin(id: string, x: number, y: number): void { const p = this.pin(id); if (p) { p.x = x; p.y = y; this.deformed = null; } }
  rotatePin(id: string, angle: number): void { const p = this.pin(id); if (p) { p.angle = angle; this.deformed = null; } }
  removePin(id: string): void { this.pins = this.pins.filter((p) => p.id !== id); if (this.activePin === id) this.activePin = null; this.deformed = null; }
  /** Pin depth: forward / backward one step (the triangles near a pin draw in its order). */
  setDepth(id: string, how: "forward" | "backward"): void {
    const order = [...this.pins].sort((a, b) => a.depth - b.depth), i = order.findIndex((p) => p.id === id), j = how === "forward" ? i + 1 : i - 1;
    if (i < 0 || j < 0 || j >= order.length) return;
    const t = order[i]!.depth; order[i]!.depth = order[j]!.depth; order[j]!.depth = t;
  }
  pin(id: string): Pin | undefined { return this.pins.find((p) => p.id === id); }
  /** The pin under a point (radius in document pixels). */
  pinAt(x: number, y: number, r = 8): Pin | null {
    let best: Pin | null = null, bd = r;
    for (const p of this.pins) { const d = Math.hypot(p.x - x, p.y - y); if (d <= bd) { bd = d; best = p; } }
    return best;
  }

  /** Control points: each pin, and two satellites that carry its rotation once it is turned (0 = turns freely). */
  private controls(): { p: number[]; q: number[] } {
    const p: number[] = [], q: number[] = [], r = this.mesh.spacing * 1.5;
    for (const pin of this.pins) {
      p.push(pin.x0, pin.y0); q.push(pin.x, pin.y);
      if (pin.angle) {
        const c = Math.cos(pin.angle), s = Math.sin(pin.angle);
        for (const [dx, dy] of [[r, 0], [0, r]] as const) { p.push(pin.x0 + dx, pin.y0 + dy); q.push(pin.x + c * dx - s * dy, pin.y + s * dx + c * dy); }
      }
    }
    return { p, q };
  }

  /** Deformed vertex positions. */
  deform(): Float64Array {
    if (this.deformed) return this.deformed;
    const { p, q } = this.controls();
    this.deformed = mlsDeform(this.mesh.verts, p, q, this.mode);
    return this.deformed;
  }

  /** Source point under a destination point (through the deformed mesh); null outside the mesh. */
  toSource(x: number, y: number): [number, number] | null {
    const D = this.deform(), S = this.mesh.verts, T = this.mesh.tris;
    for (let t = 0; t < T.length; t += 3) {
      const a = T[t]!, b = T[t + 1]!, c = T[t + 2]!;
      const x0 = D[a * 2]!, y0 = D[a * 2 + 1]!, x1 = D[b * 2]!, y1 = D[b * 2 + 1]!, x2 = D[c * 2]!, y2 = D[c * 2 + 1]!;
      const det = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
      if (!det) continue;
      const l1 = ((y2 - y0) * (x - x0) - (x2 - x0) * (y - y0)) / det, l2 = (-(y1 - y0) * (x - x0) + (x1 - x0) * (y - y0)) / det, l0 = 1 - l1 - l2;
      if (l0 < -1e-9 || l1 < -1e-9 || l2 < -1e-9) continue;
      return [l0 * S[a * 2]! + l1 * S[b * 2]! + l2 * S[c * 2]!, l0 * S[a * 2 + 1]! + l1 * S[b * 2 + 1]! + l2 * S[c * 2 + 1]!];
    }
    return null;
  }

  /** Triangle draw order from pin depth (each triangle takes the depth of its nearest pin). */
  private order(): number[] {
    const T = this.mesh.tris, S = this.mesh.verts, nt = T.length / 3, idx = Array.from({ length: nt }, (_, i) => i);
    if (this.pins.length < 2) return idx;
    const depth = new Float64Array(nt);
    for (let t = 0; t < nt; t++) {
      let cx = 0, cy = 0;
      for (let k = 0; k < 3; k++) { cx += S[T[t * 3 + k]! * 2]! / 3; cy += S[T[t * 3 + k]! * 2 + 1]! / 3; }
      let bd = Infinity;
      for (const p of this.pins) { const d = Math.hypot(p.x0 - cx, p.y0 - cy); if (d < bd) { bd = d; depth[t] = p.depth; } }
    }
    return idx.sort((a, b) => depth[a]! - depth[b]! || a - b);
  }

  /** The warped pixels. */
  render(clip?: Rect): TiledRaster {
    const mesh: TriMesh = { src: this.mesh.verts, dst: this.deform(), tris: this.mesh.tris };
    return renderMesh(this.raster, mesh, { method: this.method, order: this.order(), clip });
  }

  overlay(): OverlayShape[] {
    const out: OverlayShape[] = [];
    if (this.showMesh) {
      const D = this.deform(), T = this.mesh.tris, seen = new Set<number>();
      for (let t = 0; t < T.length; t += 3) for (let e = 0; e < 3; e++) {
        const a = T[t + e]!, b = T[t + ((e + 1) % 3)]!, key = Math.min(a, b) * 1048576 + Math.max(a, b);
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ type: "line", x1: D[a * 2]!, y1: D[a * 2 + 1]!, x2: D[b * 2]!, y2: D[b * 2 + 1]!, color: "rgba(0,0,0,0.35)", width: 1 });
      }
    }
    for (const p of this.pins) out.push({ type: "pin", x: p.x, y: p.y, id: p.id, active: p.id === this.activePin });
    return out;
  }
}
