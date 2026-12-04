// Liquify: a displacement field (two floats per cell, at a working scale so 4K layers stay light) painted by brushes:
// forward warp, reconstruct, smooth, twirl clockwise / counterclockwise, pucker, bloat, push left, freeze / thaw mask.
// The field is backward: an output pixel p shows the source at p + D(p). Brush size, density (falloff), pressure and
// rate shape each dab. Apply resamples through the field tile by tile; preview renders any region.

import { TiledRaster, rectIntersect, rectUnion, type Rect } from "../tiles.ts";
import { makeSampler, rasterSource, fromPremul, tileBlocks, type ResampleMethod } from "./resample.ts";
import { clamp } from "../../../core/util.ts";

/** Liquify brushes. @tr Sıvılaştırma fırçaları. */
export type LiquifyBrush = "forward" | "reconstruct" | "smooth" | "twirl-cw" | "twirl-ccw" | "pucker" | "bloat" | "push-left" | "freeze" | "thaw";
/** The Liquify brush modes with their labels: forward warp, reconstruct, smooth, twirl, pucker, bloat, push left, freeze and thaw. */
export const LIQUIFY_BRUSHES: { value: LiquifyBrush; label: string }[] = [
  { value: "forward", label: "Forward Warp" }, { value: "reconstruct", label: "Reconstruct" }, { value: "smooth", label: "Smooth" },
  { value: "twirl-cw", label: "Twirl Clockwise" }, { value: "twirl-ccw", label: "Twirl Counterclockwise" }, { value: "pucker", label: "Pucker" },
  { value: "bloat", label: "Bloat" }, { value: "push-left", label: "Push Left" }, { value: "freeze", label: "Freeze Mask" }, { value: "thaw", label: "Thaw Mask" },
];

export interface LiquifyBrushOptions {
  /** Diameter in document pixels. */
  size: number;
  /** 0–100: how far the full strength reaches toward the edge. */
  density: number;
  /** 0–100: strength of moving brushes. */
  pressure: number;
  /** 0–100: speed of brushes that work in place (twirl, pucker, bloat, reconstruct, smooth). */
  rate: number;
}
/** Default Liquify brush settings: size 100 px, with density, pressure and rate in percent. */
export const LIQUIFY_DEFAULTS: LiquifyBrushOptions = { size: 100, density: 50, pressure: 100, rate: 80 };

/** A displacement field over a document rectangle. */
export class LiquifyField {
  rect: Rect;
  /** Field cells per document pixel (≤ 1). */
  scale: number;
  w: number;
  h: number;
  dx: Float32Array;
  dy: Float32Array;
  /** Freeze mask 0–1 per cell (1 = frozen). */
  freeze: Float32Array;

  constructor(rect: Rect, maxCells = 4 * 1024 * 1024) {
    this.rect = { ...rect };
    this.scale = Math.min(1, Math.sqrt(maxCells / Math.max(1, rect.w * rect.h)));
    this.w = Math.max(2, Math.ceil(rect.w * this.scale));
    this.h = Math.max(2, Math.ceil(rect.h * this.scale));
    this.dx = new Float32Array(this.w * this.h);
    this.dy = new Float32Array(this.w * this.h);
    this.freeze = new Float32Array(this.w * this.h);
  }

  /** Field cell coordinates (continuous) of a document point; cell centers at i + 0.5. */
  private toCell(x: number, y: number): [number, number] { return [(x - this.rect.x) * this.scale, (y - this.rect.y) * this.scale]; }

  /** Displacement at a document point (bilinear between cells; zero outside the field). */
  at(x: number, y: number): [number, number] {
    const [cx, cy] = this.toCell(x, y);
    return sample2(this.dx, this.dy, this.w, this.h, cx - 0.5, cy - 0.5);
  }

  /** Largest displacement length (how far apply reads around a tile). */
  maxDisplacement(): number {
    let m = 0;
    for (let i = 0; i < this.dx.length; i++) { const d = this.dx[i]! * this.dx[i]! + this.dy[i]! * this.dy[i]!; if (d > m) m = d; }
    return Math.sqrt(m);
  }

  /** True when nothing is displaced. */
  isIdentity(): boolean { for (let i = 0; i < this.dx.length; i++) if (this.dx[i] || this.dy[i]) return false; return true; }

  /** Reconstruct all by an amount (0–1; 1 = back to the original), frozen areas kept. */
  reconstructAll(amount = 1): void {
    const a = clamp(amount, 0, 1);
    for (let i = 0; i < this.dx.length; i++) { const k = 1 - a * (1 - this.freeze[i]!); this.dx[i]! *= k; this.dy[i]! *= k; }
  }
  /** Restore all: no displacement and no freeze mask. */
  restoreAll(): void { this.dx.fill(0); this.dy.fill(0); this.freeze.fill(0); }
  thawAll(): void { this.freeze.fill(0); }
  invertFreeze(): void { for (let i = 0; i < this.freeze.length; i++) this.freeze[i] = 1 - this.freeze[i]!; }

  /**
   * One brush dab at (x, y). `dirX` / `dirY` is the stroke movement since the last dab (document pixels) for the moving
   * brushes; `pressure` is the pen pressure 0–1. Returns the document rectangle that changed.
   */
  dab(brush: LiquifyBrush, x: number, y: number, o: LiquifyBrushOptions, dirX = 0, dirY = 0, pressure = 1): Rect | null {
    const R = (o.size / 2) * this.scale;
    if (R <= 0) return null;
    const [cx, cy] = this.toCell(x, y);
    const i0 = Math.max(0, Math.floor(cx - R)), i1 = Math.min(this.w - 1, Math.ceil(cx + R));
    const j0 = Math.max(0, Math.floor(cy - R)), j1 = Math.min(this.h - 1, Math.ceil(cy + R));
    if (i1 < i0 || j1 < j0) return null;
    const hard = clamp(o.density / 100, 0, 1), strength = (o.pressure / 100) * pressure, rate = (o.rate / 100) * pressure;
    const fall = (d: number): number => {
      const t = d / R;
      if (t >= 1) return 0;
      const s = 1 - t * t;
      return (1 - hard) * s * s + hard * Math.min(1, s * 2);
    };
    // brushes that read the field around them work on a copy of the area
    const bw = i1 - i0 + 1, bh = j1 - j0 + 1;
    const ox = this.dx.slice(), oy = this.dy.slice();
    const sc = this.scale;
    let mvx = dirX, mvy = dirY;
    if (brush === "push-left") { mvx = dirY; mvy = -dirX; }
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = i + 0.5, py = j + 0.5, k = j * this.w + i;
      let w = fall(Math.hypot(px - cx, py - cy));
      if (!w) continue;
      if (brush === "freeze") { this.freeze[k] = Math.min(1, this.freeze[k]! + w * rate); continue; }
      if (brush === "thaw") { this.freeze[k] = Math.max(0, this.freeze[k]! - w * rate); continue; }
      w *= 1 - this.freeze[k]!;
      if (!w) continue;
      switch (brush) {
        case "forward": case "push-left": {
          // D'(p) = D(p − w·m) − w·m: the content under the brush travels with the stroke
          const mx = w * strength * mvx, my = w * strength * mvy;
          const [ax, ay] = sample2(ox, oy, this.w, this.h, px - 0.5 - mx * sc, py - 0.5 - my * sc);
          this.dx[k] = ax - mx; this.dy[k] = ay - my;
          break;
        }
        case "twirl-cw": case "twirl-ccw": case "pucker": case "bloat": {
          // the output at p shows what was at q
          const rx = (px - cx) / sc, ry = (py - cy) / sc;
          let qx: number, qy: number;
          if (brush === "twirl-cw" || brush === "twirl-ccw") {
            const a = (brush === "twirl-cw" ? -1 : 1) * w * rate * 0.12, c = Math.cos(a), s = Math.sin(a);
            qx = rx * c - ry * s; qy = rx * s + ry * c;
          } else {
            const f = 1 + (brush === "pucker" ? 1 : -1) * w * rate * 0.08;
            qx = rx * f; qy = ry * f;
          }
          const [ax, ay] = sample2(ox, oy, this.w, this.h, cx - 0.5 + qx * sc, cy - 0.5 + qy * sc);
          this.dx[k] = qx + ax - rx; this.dy[k] = qy + ay - ry;
          break;
        }
        case "reconstruct": { const f = 1 - Math.min(1, w * rate * 0.5); this.dx[k]! *= f; this.dy[k]! *= f; break; }
        case "smooth": {
          let sx = 0, sy = 0, n = 0;
          for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
            const a = i + di, b = j + dj;
            if (a < 0 || b < 0 || a >= this.w || b >= this.h) continue;
            sx += ox[b * this.w + a]!; sy += oy[b * this.w + a]!; n++;
          }
          const f = Math.min(1, w * rate * 0.5);
          this.dx[k] = ox[k]! + (sx / n - ox[k]!) * f; this.dy[k] = oy[k]! + (sy / n - oy[k]!) * f;
          break;
        }
      }
    }
    const m = brush === "forward" || brush === "push-left" ? Math.hypot(dirX, dirY) * strength : 0;
    return { x: Math.floor(this.rect.x + i0 / sc - m - 1), y: Math.floor(this.rect.y + j0 / sc - m - 1), w: Math.ceil((bw) / sc + 2 * m + 2), h: Math.ceil((bh) / sc + 2 * m + 2) };
  }

  /** A stroke segment: dabs spaced a quarter of the brush apart. */
  stroke(brush: LiquifyBrush, x0: number, y0: number, x1: number, y1: number, o: LiquifyBrushOptions, pressure = 1): Rect | null {
    const len = Math.hypot(x1 - x0, y1 - y0), step = Math.max(1, o.size / 8), n = Math.max(1, Math.ceil(len / step));
    let dirty: Rect | null = null;
    for (let i = 1; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n;
      dirty = rectUnion(dirty, this.dab(brush, x, y, o, (x1 - x0) / n, (y1 - y0) / n, pressure));
    }
    return dirty;
  }
}

function sample2(ax: Float32Array, ay: Float32Array, w: number, h: number, x: number, y: number): [number, number] {
  const i0 = Math.floor(x), j0 = Math.floor(y), fx = x - i0, fy = y - j0;
  let rx = 0, ry = 0;
  for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) {
    const i = i0 + a, j = j0 + b;
    if (i < 0 || j < 0 || i >= w || j >= h) continue;
    const wt = (a ? fx : 1 - fx) * (b ? fy : 1 - fy), k = j * w + i;
    rx += ax[k]! * wt; ry += ay[k]! * wt;
  }
  return [rx, ry];
}

/** Liquified pixels of a region (straight RGBA), for previews. */
export function liquifyRegion(src: TiledRaster, field: LiquifyField, r: Rect, method: ResampleMethod = "bilinear"): Float32Array {
  const m = Math.ceil(field.maxDisplacement()) + 3;
  const source = rasterSource(src, { x: r.x - m, y: r.y - m, w: r.w + 2 * m, h: r.h + 2 * m });
  const s = makeSampler(source, method === "nearest" ? "nearest" : method === "bilinear" ? "bilinear" : method);
  const out = new Float32Array(r.w * r.h * 4);
  for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
    const px = r.x + x + 0.5, py = r.y + y + 0.5;
    const [dx, dy] = field.at(px, py);
    s(px + dx, py + dy, out, (y * r.w + x) * 4);
  }
  return fromPremul(out, src.depth === 32);
}

/** Preview: the liquified pixels of any region (straight RGBA floats). */
export const liquifyPreview = liquifyRegion;

/** Apply the field: a new raster with the field's area resampled (the rest copied). */
export function applyLiquify(src: TiledRaster, field: LiquifyField, method: ResampleMethod = "bilinear"): TiledRaster {
  const out = src.clone();
  if (field.isIdentity()) return out;
  const area = rectUnion(src.tileBounds(), null);
  const fr = field.rect;
  const target = area ? rectUnion(area, fr) : fr;
  const todo = rectIntersect(target!, fr);
  if (!todo) return out;
  for (const b of tileBlocks(todo)) out.write(b.x, b.y, b.w, b.h, liquifyRegion(src, field, b, method));
  return out;
}
