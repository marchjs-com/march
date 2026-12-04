// Perspective warp: in layout mode the user draws one or more quads along the planes of the picture (corners that meet
// are shared, so joined planes stay joined); in warp mode the corners move and each quad's pixels follow its own
// homography. Straighten helpers make near-vertical / near-horizontal edges exactly so. Pixels outside every quad follow
// the nearest one.

import { TiledRaster, rectIntersect, type Rect } from "../tiles.ts";
import type { OverlayShape } from "../tools/tool.ts";
import { apply, boundsOf, mapRect, quadToQuad, type Mat3, type Pt, type Quad } from "./matrix.ts";
import { makeSampler, rasterSource, fromPremul, tileBlocks, footprint, type ResampleMethod } from "./resample.ts";

export interface PlaneQuad { src: Quad; dst: Quad }

const copyQuad = (q: Quad): Quad => q.map((p) => [p[0], p[1]] as Pt) as Quad;

/** A perspective warp session: quads drawn along the planes of the picture are laid out, then their corners move and each plane follows its own homography. */
export class PerspectiveWarp {
  quads: PlaneQuad[] = [];
  mode: "layout" | "warp" = "layout";
  /** Corners closer than this (document pixels) join when a quad is added in layout mode. */
  snap = 12;

  /** Add a plane (layout mode). Corners near existing corners snap onto them and become shared. */
  addQuad(q: Quad): number {
    const s = copyQuad(q);
    for (let i = 0; i < 4; i++) for (const other of this.quads) for (const c of other.src) if (Math.hypot(c[0] - s[i]![0], c[1] - s[i]![1]) <= this.snap) s[i] = [c[0], c[1]];
    this.quads.push({ src: s, dst: copyQuad(s) });
    return this.quads.length - 1;
  }
  removeQuad(i: number): void { this.quads.splice(i, 1); }

  /** Corners sharing one source point with corner `c` of quad `qi` (including it). */
  private shared(qi: number, c: number): [number, number][] {
    const p = this.quads[qi]!.src[c]!, out: [number, number][] = [];
    this.quads.forEach((q, i) => q.src.forEach((s, k) => { if (Math.abs(s[0] - p[0]) < 1e-6 && Math.abs(s[1] - p[1]) < 1e-6) out.push([i, k]); }));
    return out;
  }

  /** Move a corner: the plane outline in layout mode, the warped position in warp mode; shared corners move together. */
  moveCorner(qi: number, c: number, x: number, y: number): void {
    for (const [i, k] of this.shared(qi, c)) {
      const q = this.quads[i]!;
      if (this.mode === "layout") { q.src[k] = [x, y]; q.dst[k] = [x, y]; } else q.dst[k] = [x, y];
    }
  }

  /** The corner under a point (radius in document pixels). */
  cornerAt(x: number, y: number, r = 8): [number, number] | null {
    let best: [number, number] | null = null, bd = r;
    this.quads.forEach((q, i) => (this.mode === "layout" ? q.src : q.dst).forEach((p, k) => { const d = Math.hypot(p[0] - x, p[1] - y); if (d <= bd) { bd = d; best = [i, k]; } }));
    return best;
  }

  /** Make edges within `tolerance` degrees of vertical / horizontal exactly so (warp mode). */
  straighten(which: "vertical" | "horizontal" | "both" = "both", tolerance = 30): void {
    const t = Math.tan((tolerance * Math.PI) / 180);
    for (let qi = 0; qi < this.quads.length; qi++) for (let e = 0; e < 4; e++) {
      const q = this.quads[qi]!, a = q.dst[e]!, b = q.dst[(e + 1) % 4]!;
      const dx = b[0] - a[0], dy = b[1] - a[1];
      if (which !== "horizontal" && Math.abs(dx) <= Math.abs(dy) * t) {
        const x = (a[0] + b[0]) / 2;
        this.moveCorner(qi, e, x, a[1]); this.moveCorner(qi, (e + 1) % 4, x, this.quads[qi]!.dst[(e + 1) % 4]![1]);
      } else if (which !== "vertical" && Math.abs(dy) <= Math.abs(dx) * t) {
        const y = (a[1] + b[1]) / 2;
        this.moveCorner(qi, e, a[0], y); this.moveCorner(qi, (e + 1) % 4, this.quads[qi]!.dst[(e + 1) % 4]![0], y);
      }
    }
  }

  /** Destination → source homographies, one per quad. */
  inverses(): (Mat3 | null)[] { return this.quads.map((q) => quadToQuad(q.dst, q.src)); }

  /** Render a raster through the planes. */
  render(src: TiledRaster, method: ResampleMethod = "bilinear", clip?: Rect): TiledRaster {
    const out = new TiledRaster(src.depth), sb = src.tileBounds();
    if (!sb || !this.quads.length) return src.clone();
    const inv = this.inverses(), fwd = this.quads.map((q) => quadToQuad(q.src, q.dst));
    let area: Rect | null = null;
    for (const f of fwd) if (f) { const b = boundsOf(mapRect(f, sb)); area = area ? { x: Math.min(area.x, b.x), y: Math.min(area.y, b.y), w: Math.max(area.x + area.w, b.x + b.w) - Math.min(area.x, b.x), h: Math.max(area.y + area.h, b.y + b.h) - Math.min(area.y, b.y) } : b; }
    if (!area) return out;
    // keep runaway perspective in check
    const lim = { x: sb.x - sb.w * 2, y: sb.y - sb.h * 2, w: sb.w * 5, h: sb.h * 5 };
    area = rectIntersect(area, clip ?? lim);
    if (!area) return out;
    const centers = this.quads.map((q) => [(q.dst[0][0] + q.dst[1][0] + q.dst[2][0] + q.dst[3][0]) / 4, (q.dst[0][1] + q.dst[1][1] + q.dst[2][1] + q.dst[3][1]) / 4] as Pt);
    const pick = (x: number, y: number): number => {
      for (let i = 0; i < this.quads.length; i++) if (inv[i] && inQuad(this.quads[i]!.dst, x, y)) return i;
      let bi = 0, bd = Infinity;
      centers.forEach((c, i) => { const d = Math.hypot(c[0] - x, c[1] - y); if (inv[i] && d < bd) { bd = d; bi = i; } });
      return bi;
    };
    for (const blk of tileBlocks(area)) {
      const pts: Pt[] = [];
      for (const m of inv) if (m) for (const [x, y] of [[blk.x, blk.y], [blk.x + blk.w, blk.y], [blk.x, blk.y + blk.h], [blk.x + blk.w, blk.y + blk.h]] as Pt[]) pts.push(apply(m, x, y));
      const nb = boundsOf(pts.filter((p) => Number.isFinite(p[0]) && Number.isFinite(p[1])));
      const need = rectIntersect({ x: nb.x - 4, y: nb.y - 4, w: nb.w + 8, h: nb.h + 8 }, sb);
      if (!need || need.w * need.h > 16 * 1024 * 1024) continue;
      const source = rasterSource(src, need), px = new Float32Array(blk.w * blk.h * 4);
      const samplers = inv.map((m) => (m ? makeSampler(source, method, ...footprint(m, blk.x + blk.w / 2, blk.y + blk.h / 2)) : null));
      for (let y = 0; y < blk.h; y++) for (let x = 0; x < blk.w; x++) {
        const cx = blk.x + x + 0.5, cy = blk.y + y + 0.5, i = pick(cx, cy), m = inv[i]!;
        const w = m[6]! * cx + m[7]! * cy + m[8]!;
        if (w <= 0) continue;
        const [u, v] = apply(m, cx, cy);
        samplers[i]!(u, v, px, (y * blk.w + x) * 4);
      }
      out.write(blk.x, blk.y, blk.w, blk.h, fromPremul(px, src.depth === 32));
    }
    return out;
  }

  overlay(): OverlayShape[] {
    const out: OverlayShape[] = [];
    this.quads.forEach((q, i) => {
      const pts = this.mode === "layout" ? q.src : q.dst;
      out.push({ type: "polyline", points: pts.map((p) => [p[0], p[1]] as [number, number]), closed: true });
      // a light grid inside each plane shows its perspective
      const H = quadToQuad([[0, 0], [1, 0], [1, 1], [0, 1]], pts);
      if (H) for (let k = 1; k < 4; k++) {
        const a = apply(H, k / 4, 0), b = apply(H, k / 4, 1), c = apply(H, 0, k / 4), d = apply(H, 1, k / 4);
        out.push({ type: "line", x1: a[0], y1: a[1], x2: b[0], y2: b[1], dash: true }, { type: "line", x1: c[0], y1: c[1], x2: d[0], y2: d[1], dash: true });
      }
      pts.forEach((p, k) => out.push({ type: "handle", x: p[0], y: p[1], id: `q${i}:${k}`, shape: "square" }));
    });
    return out;
  }
}

/** Point in a convex or concave quad (even-odd). */
export function inQuad(q: Quad, x: number, y: number): boolean {
  let c = false;
  for (let i = 0, j = 3; i < 4; j = i++) {
    const [xi, yi] = q[i]!, [xj, yj] = q[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/** The homography of a single plane (perspective crop, one-quad warps). */
export const planeHomography = (from: Quad, to: Quad): Mat3 | null => quadToQuad(from, to);
