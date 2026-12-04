// The resampling core of every geometric operation: interpolation kernels (nearest, bilinear, bicubic and its smoother /
// sharper variants, Lanczos-3, "preserve details" = Lanczos + a light unsharp), inverse mapping through a 3×3
// projective matrix (affine and perspective), triangle meshes (warp, puppet) and displacement fields (liquify).
// Rasters are processed per destination tile: only the source region a tile needs is read, so huge layers never need
// one buffer. Sampling runs on premultiplied colors and outside pixels count as transparent, so edges come out
// anti-aliased; when the map shrinks, the kernel widens with the local scale (no aliasing on downscale).

import { Mask, TiledRaster, TILE, rectIntersect, type Rect } from "../tiles.ts";
import { apply, boundsOf, invert, isAffine, isIdentity, isPixelExact, type Mat3, type Pt } from "./matrix.ts";
import { lanczos } from "../../geometry.ts";

/** Interpolation used when pixels move. @tr Yeniden örnekleme yöntemi. */
export type ResampleMethod = "nearest" | "bilinear" | "bicubic" | "bicubic-smoother" | "bicubic-sharper" | "lanczos" | "preserve-details";
/** The interpolation methods offered when pixels move or resize, with their labels (nearest, bilinear, bicubic variants, Lanczos, preserve details). */
export const RESAMPLE_METHODS: { value: ResampleMethod; label: string }[] = [
  { value: "preserve-details", label: "Preserve Details (enlargement)" },
  { value: "bicubic-smoother", label: "Bicubic Smoother (enlargement)" },
  { value: "bicubic-sharper", label: "Bicubic Sharper (reduction)" },
  { value: "bicubic", label: "Bicubic (smooth gradients)" },
  { value: "bilinear", label: "Bilinear" },
  { value: "lanczos", label: "Lanczos" },
  { value: "nearest", label: "Nearest Neighbor (hard edges)" },
];

/** Injected from march/image when it lands: a real unsharp mask for "preserve details". */
export const resampleHooks: { sharpen?: ((px: Float32Array, w: number, h: number, amount: number) => void) | undefined } = {};

interface Kernel { radius: number; f: (x: number) => number }
const keys = (a: number): Kernel => ({
  radius: 2,
  f: (x) => {
    x = Math.abs(x);
    if (x < 1) return ((a + 2) * x - (a + 3)) * x * x + 1;
    if (x < 2) return ((a * x - 5 * a) * x + 8 * a) * x - 4 * a;
    return 0;
  },
});
const mitchell = (B: number, C: number): Kernel => ({
  radius: 2,
  f: (x) => {
    x = Math.abs(x);
    if (x < 1) return ((12 - 9 * B - 6 * C) * x * x * x + (-18 + 12 * B + 6 * C) * x * x + (6 - 2 * B)) / 6;
    if (x < 2) return ((-B - 6 * C) * x * x * x + (6 * B + 30 * C) * x * x + (-12 * B - 48 * C) * x + (8 * B + 24 * C)) / 6;
    return 0;
  },
});
const KERNELS: Record<Exclude<ResampleMethod, "nearest">, Kernel> = {
  bilinear: { radius: 1, f: (x) => Math.max(0, 1 - Math.abs(x)) },
  bicubic: keys(-0.5),
  "bicubic-sharper": keys(-0.75),
  "bicubic-smoother": mitchell(1 / 3, 1 / 3),
  lanczos: { radius: 3, f: (x) => lanczos(x) },
  "preserve-details": { radius: 3, f: (x) => lanczos(x) },
};
/** Kernel tables (1/LUT_RES pixel steps): integer offsets hit exact entries, so interpolating kernels stay lossless. */
const LUT_RES = 1024;
const luts = new Map<string, Float64Array>();
function kernelLut(m: Exclude<ResampleMethod, "nearest">): Float64Array {
  let t = luts.get(m);
  if (!t) {
    const K = KERNELS[m];
    t = new Float64Array(K.radius * LUT_RES + 2);
    for (let i = 0; i < t.length; i++) t[i] = K.f(i / LUT_RES);
    luts.set(m, t);
  }
  return t;
}
/** Returns how many source pixels around a point the resampling method reads (0.5 for nearest). */
export const kernelRadius =(m: ResampleMethod): number => (m === "nearest" ? 0.5 : KERNELS[m].radius);

/** A source buffer: `ch` channels over the document rectangle (x, y, w, h); reads outside it give `outside`. */
export interface Source { data: Float32Array; x: number; y: number; w: number; h: number; ch: number; outside: number }

/** A point sampler: writes the `ch` channels at continuous source position (u, v) (pixel centers at i + 0.5). */
export type Sampler = (u: number, v: number, out: Float32Array, o: number) => void;

/**
 * Make a sampler over a source buffer. `fx` / `fy` ≥ 1 widen the kernel for downscaling (source pixels per output
 * pixel along each source axis).
 */
export function makeSampler(src: Source, method: ResampleMethod, fx = 1, fy = 1): Sampler {
  const { data, x: bx, y: by, w, h, ch, outside } = src;
  if (method === "nearest") {
    return (u, v, out, o) => {
      const i = Math.floor(u) - bx, j = Math.floor(v) - by;
      if (i < 0 || j < 0 || i >= w || j >= h) { for (let c = 0; c < ch; c++) out[o + c] = outside; return; }
      const s = (j * w + i) * ch;
      for (let c = 0; c < ch; c++) out[o + c] = data[s + c]!;
    };
  }
  if (method === "bilinear" && fx <= 1 && fy <= 1) {
    return (u, v, out, o) => {
      const sx = u - 0.5 - bx, sy = v - 0.5 - by;
      const i0 = Math.floor(sx), j0 = Math.floor(sy), ax = sx - i0, ay = sy - j0;
      const in0 = i0 >= 0 && i0 < w, in1 = i0 + 1 >= 0 && i0 + 1 < w, jn0 = j0 >= 0 && j0 < h, jn1 = j0 + 1 >= 0 && j0 + 1 < h;
      const w00 = (1 - ax) * (1 - ay), w10 = ax * (1 - ay), w01 = (1 - ax) * ay, w11 = ax * ay;
      for (let c = 0; c < ch; c++) {
        const p00 = in0 && jn0 ? data[(j0 * w + i0) * ch + c]! : outside;
        const p10 = in1 && jn0 ? data[(j0 * w + i0 + 1) * ch + c]! : outside;
        const p01 = in0 && jn1 ? data[((j0 + 1) * w + i0) * ch + c]! : outside;
        const p11 = in1 && jn1 ? data[((j0 + 1) * w + i0 + 1) * ch + c]! : outside;
        out[o + c] = p00 * w00 + p10 * w10 + p01 * w01 + p11 * w11;
      }
    };
  }
  const lut = kernelLut(method), R = KERNELS[method].radius;
  const rx = R * fx, ry = R * fy, kx = LUT_RES / fx, ky = LUT_RES / fy, lutMax = lut.length - 1;
  const nx = Math.ceil(rx * 2) + 2, ny = Math.ceil(ry * 2) + 2;
  const wx = new Float64Array(nx), wy = new Float64Array(ny), acc = new Float64Array(ch);
  return (u, v, out, o) => {
    const sx = u - 0.5 - bx, sy = v - 0.5 - by;
    const i0 = Math.ceil(sx - rx), j0 = Math.ceil(sy - ry);
    const i1 = Math.floor(sx + rx), j1 = Math.floor(sy + ry);
    let sumX = 0, sumY = 0;
    const ni = Math.min(nx, i1 - i0 + 1), nj = Math.min(ny, j1 - j0 + 1);
    for (let k = 0; k < ni; k++) { const d = Math.abs(i0 + k - sx) * kx; const t = d >= lutMax ? 0 : lut[(d + 0.5) | 0]!; wx[k] = t; sumX += t; }
    for (let k = 0; k < nj; k++) { const d = Math.abs(j0 + k - sy) * ky; const t = d >= lutMax ? 0 : lut[(d + 0.5) | 0]!; wy[k] = t; sumY += t; }
    const norm = 1 / (sumX * sumY || 1);
    if (ch === 4) {
      let a0 = 0, a1 = 0, a2 = 0, a3 = 0;
      for (let kj = 0; kj < nj; kj++) {
        const j = j0 + kj, wyv = wy[kj]!;
        if (!wyv || j < 0 || j >= h) continue;
        for (let ki = 0; ki < ni; ki++) {
          const i = i0 + ki;
          if (i < 0 || i >= w) continue;
          const wgt = wx[ki]! * wyv, s = (j * w + i) * 4;
          a0 += data[s]! * wgt; a1 += data[s + 1]! * wgt; a2 += data[s + 2]! * wgt; a3 += data[s + 3]! * wgt;
        }
      }
      // RGBA sources are transparent outside (outside = 0)
      out[o] = a0 * norm; out[o + 1] = a1 * norm; out[o + 2] = a2 * norm; out[o + 3] = a3 * norm;
      return;
    }
    acc.fill(0);
    for (let kj = 0; kj < nj; kj++) {
      const j = j0 + kj, wyv = wy[kj]!;
      if (!wyv) continue;
      const rowIn = j >= 0 && j < h;
      for (let ki = 0; ki < ni; ki++) {
        const i = i0 + ki, wgt = wx[ki]! * wyv;
        if (!wgt) continue;
        if (rowIn && i >= 0 && i < w) { const s = (j * w + i) * ch; for (let c = 0; c < ch; c++) acc[c]! += data[s + c]! * wgt; }
        else if (outside) for (let c = 0; c < ch; c++) acc[c]! += outside * wgt;
      }
    }
    for (let c = 0; c < ch; c++) out[o + c] = acc[c]! * norm;
  };
}

// ——— premultiplied buffers ———

/** Converts a straight-alpha float RGBA buffer to premultiplied alpha in place and returns it. */
export function toPremul(px: Float32Array): Float32Array {
  for (let i = 0; i < px.length; i += 4) { const a = px[i + 3]!; px[i]! *= a; px[i + 1]! *= a; px[i + 2]! *= a; }
  return px;
}
/** Back to straight alpha; clamps the ringing of negative-lobe kernels (alpha 0–1, color within alpha). */
export function fromPremul(px: Float32Array, float = false): Float32Array {
  for (let i = 0; i < px.length; i += 4) {
    let a = px[i + 3]!;
    if (a <= 1e-7) { px[i] = px[i + 1] = px[i + 2] = px[i + 3] = 0; continue; }
    if (a > 1) a = 1;
    const k = 1 / a;
    for (let c = 0; c < 3; c++) {
      let v = px[i + c]! * k;
      if (!float) v = v < 0 ? 0 : v > 1 ? 1 : v;
      else if (v < 0) v = 0;
      px[i + c] = v;
    }
    px[i + 3] = a;
  }
  return px;
}

/** Read a raster region as a premultiplied source. */
export function rasterSource(r: TiledRaster, rect: Rect): Source {
  return { data: toPremul(r.read(rect.x, rect.y, rect.w, rect.h)), x: rect.x, y: rect.y, w: rect.w, h: rect.h, ch: 4, outside: 0 };
}

/** A mask as a one-channel source (0–1) with its `outside` value. */
export function maskSource(m: Mask): Source {
  const d = new Float32Array(m.data.length);
  for (let i = 0; i < d.length; i++) d[i] = m.data[i]! / 255;
  return { data: d, x: 0, y: 0, w: m.width, h: m.height, ch: 1, outside: m.outside / 255 };
}

/** Source pixels per output pixel along each source axis at an output point (for kernel widening). */
export function footprint(inv: Mat3, x: number, y: number): [number, number] {
  const [u0, v0] = apply(inv, x, y), [u1, v1] = apply(inv, x + 1, y), [u2, v2] = apply(inv, x, y + 1);
  return [Math.max(1, Math.hypot(u1 - u0, u2 - u0)), Math.max(1, Math.hypot(v1 - v0, v2 - v0))];
}

/** Sample a destination rectangle through the inverse map into `out` (ch channels per pixel). */
export function sampleRect(src: Source, inv: Mat3, dst: Rect, method: ResampleMethod, out = new Float32Array(dst.w * dst.h * src.ch)): Float32Array {
  const [fx, fy] = method === "nearest" ? [1, 1] : footprint(inv, dst.x + dst.w / 2, dst.y + dst.h / 2);
  const s = makeSampler(src, method, fx, fy), ch = src.ch;
  const affine = inv[6] === 0 && inv[7] === 0;
  for (let y = 0; y < dst.h; y++) {
    const py = dst.y + y + 0.5;
    for (let x = 0; x < dst.w; x++) {
      const px = dst.x + x + 0.5;
      let u: number, v: number;
      if (affine) { u = inv[0]! * px + inv[1]! * py + inv[2]!; v = inv[3]! * px + inv[4]! * py + inv[5]!; }
      else {
        const w = inv[6]! * px + inv[7]! * py + inv[8]!;
        if (w <= 0) { for (let c = 0; c < ch; c++) out[(y * dst.w + x) * ch + c] = src.outside; continue; }
        u = (inv[0]! * px + inv[1]! * py + inv[2]!) / w; v = (inv[3]! * px + inv[4]! * py + inv[5]!) / w;
      }
      s(u, v, out, (y * dst.w + x) * ch);
    }
  }
  return out;
}

/** Light unsharp for "preserve details" (3×3). */
function sharpen(px: Float32Array, w: number, h: number, amount: number): void {
  if (resampleHooks.sharpen) { resampleHooks.sharpen(px, w, h, amount); return; }
  // fallback until march/image lands: 3×3 unsharp mask on premultiplied RGBA
  const src = px.slice();
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = (y * w + x) * 4;
    for (let c = 0; c < 4; c++) {
      let s = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s += src[i + (dy * w + dx) * 4 + c]!;
      px[i + c] = src[i + c]! + amount * (src[i + c]! - s / 9);
    }
  }
}

export interface TransformOptions {
  method?: ResampleMethod | undefined;
  /** Only this part of the destination is produced (document pixels). */
  clip?: Rect | undefined;
  /** Only this part of the source is used. */
  srcRect?: Rect | undefined;
  /** Write into this raster instead of a new one (it is not cleared). */
  out?: TiledRaster | undefined;
}

/** The largest source region read at once (pixels): bigger needs split the destination block. */
const MAX_READ = 4 * 1024 * 1024;

/** Split `r` into document-grid tile blocks. */
export function tileBlocks(r: Rect): Rect[] {
  const out: Rect[] = [];
  const x0 = Math.floor(r.x / TILE) * TILE, y0 = Math.floor(r.y / TILE) * TILE;
  for (let y = y0; y < r.y + r.h; y += TILE) for (let x = x0; x < r.x + r.w; x += TILE) {
    const b = rectIntersect({ x, y, w: TILE, h: TILE }, r);
    if (b) out.push(b);
  }
  return out;
}

/** Map a raster through `m` (source document pixels → destination document pixels). Returns the new raster. */
export function transformRaster(src: TiledRaster, m: Mat3, opts: TransformOptions = {}): TiledRaster {
  const method = opts.method ?? "bicubic";
  const out = opts.out ?? new TiledRaster(src.depth);
  // perspective maps blow up whole-tile bounds near the horizon: use the exact content bounds there
  let sb = isAffine(m) ? src.tileBounds() : src.bounds();
  if (sb && opts.srcRect) sb = rectIntersect(sb, opts.srcRect);
  if (!sb) return out;
  // whole-pixel moves are exact copies
  if (!opts.out && !opts.srcRect && !opts.clip && (isIdentity(m) || (isPixelExact(m) && m[0] === 1 && m[4] === 1))) {
    const c = src.clone();
    c.ox += Math.round(m[2]!); c.oy += Math.round(m[5]!);
    return c;
  }
  const inv = invert(m);
  if (!inv) return out;
  const exact = isPixelExact(m);
  let db = boundsOf([apply(m, sb.x, sb.y), apply(m, sb.x + sb.w, sb.y), apply(m, sb.x + sb.w, sb.y + sb.h), apply(m, sb.x, sb.y + sb.h)]);
  const ws = [sb.x, sb.x + sb.w].flatMap((x) => [sb.y, sb.y + sb.h].map((y) => m[6]! * x + m[7]! * y + m[8]!));
  if (ws.some((w) => w <= 0)) db = opts.clip ?? { x: sb.x - 2 * sb.w, y: sb.y - 2 * sb.h, w: 5 * sb.w, h: 5 * sb.h };
  if (opts.clip) { const c = rectIntersect(db, opts.clip); if (!c) return out; db = c; }
  const R = kernelRadius(exact ? "nearest" : method);
  const run = (blk: Rect): void => {
    const q = [apply(inv, blk.x, blk.y), apply(inv, blk.x + blk.w, blk.y), apply(inv, blk.x + blk.w, blk.y + blk.h), apply(inv, blk.x, blk.y + blk.h)];
    const [fx, fy] = exact ? [1, 1] : footprint(inv, blk.x + blk.w / 2, blk.y + blk.h / 2);
    const mg = Math.ceil(R * Math.max(fx, fy)) + 2;
    const qb = boundsOf(q);
    const need = rectIntersect({ x: qb.x - mg, y: qb.y - mg, w: qb.w + 2 * mg, h: qb.h + 2 * mg }, sb!);
    if (!need) return;
    if (need.w * need.h > MAX_READ && blk.w > 16 && blk.h > 16) {
      const hw = Math.floor(blk.w / 2), hh = Math.floor(blk.h / 2);
      run({ x: blk.x, y: blk.y, w: hw, h: hh }); run({ x: blk.x + hw, y: blk.y, w: blk.w - hw, h: hh });
      run({ x: blk.x, y: blk.y + hh, w: hw, h: blk.h - hh }); run({ x: blk.x + hw, y: blk.y + hh, w: blk.w - hw, h: blk.h - hh });
      return;
    }
    const source = rasterSource(src, need);
    if (method === "preserve-details" && !exact) {
      const g: Rect = { x: blk.x - 1, y: blk.y - 1, w: blk.w + 2, h: blk.h + 2 };
      const px = sampleRect(source, inv, g, "lanczos");
      sharpen(px, g.w, g.h, 0.35);
      const inner = new Float32Array(blk.w * blk.h * 4);
      for (let y = 0; y < blk.h; y++) inner.set(px.subarray(((y + 1) * g.w + 1) * 4, ((y + 1) * g.w + 1 + blk.w) * 4), y * blk.w * 4);
      out.write(blk.x, blk.y, blk.w, blk.h, fromPremul(inner, src.depth === 32));
      return;
    }
    const px = sampleRect(source, inv, blk, exact ? "nearest" : method);
    out.write(blk.x, blk.y, blk.w, blk.h, fromPremul(px, src.depth === 32));
  };
  for (const blk of tileBlocks(db)) run(blk);
  return out;
}

/** Map a document-size mask through `m` into a new mask of size w × h (the outside value is kept). */
export function transformMask(mask: Mask, m: Mat3, w: number, h: number, method: ResampleMethod = "bilinear"): Mask {
  const out = new Mask(w, h);
  out.outside = mask.outside;
  const inv = invert(m);
  if (!inv) return out;
  const exact = isPixelExact(m);
  const px = sampleRect(maskSource(mask), inv, { x: 0, y: 0, w, h }, exact ? "nearest" : method);
  const d = out.data;
  for (let i = 0; i < d.length; i++) { const v = px[i]!; d[i] = v <= 0 ? 0 : v >= 1 ? 255 : Math.round(v * 255); }
  return out;
}

/** Map a float plane (w × h, one channel) through `m` into a new plane (dw × dh). */
export function transformPlane(p: Float32Array, w: number, h: number, m: Mat3, dw: number, dh: number, method: ResampleMethod = "bilinear", outside = 0): Float32Array {
  const inv = invert(m);
  if (!inv) return new Float32Array(dw * dh);
  return sampleRect({ data: p, x: 0, y: 0, w, h, ch: 1, outside }, inv, { x: 0, y: 0, w: dw, h: dh }, method);
}

/**
 * Replace a raster's pixels with another's (journaled, so it is part of the open history step). The target keeps its
 * identity (layers, caches and the history refer to it).
 */
export function replaceRaster(target: TiledRaster, from: TiledRaster): void {
  target.clear();
  target.ox = from.ox; target.oy = from.oy;
  if (from.depth !== target.depth) from = from.convert(target.depth);
  for (const [k, t] of from.tiles) {
    const tx = Math.floor(k / 65536) - 32768, ty = (k % 65536) - 32768;
    target.tileForWrite(tx, ty).set(t);
  }
}

// ——— triangle meshes (warp, puppet, perspective warp) ———

/** A triangle mesh: source and destination vertex positions (x, y pairs, document pixels) and vertex index triples. */
export interface TriMesh { src: Float64Array | number[]; dst: Float64Array | number[]; tris: Uint32Array | number[] }

/** Draw order of triangles (later ones cover earlier ones where the mesh folds over itself). */
export function renderMesh(src: TiledRaster, mesh: TriMesh, opts: { method?: ResampleMethod | undefined; order?: ArrayLike<number> | undefined; clip?: Rect | undefined } = {}): TiledRaster {
  const method = opts.method === "nearest" ? "nearest" : "bilinear";
  const out = new TiledRaster(src.depth);
  const S = mesh.src, D = mesh.dst, T = mesh.tris, nt = T.length / 3;
  const sb = src.tileBounds();
  if (!sb || !nt) return out;
  const order = opts.order ? Array.from(opts.order) : Array.from({ length: nt }, (_, i) => i);
  // per triangle: dest → source affine (u = a·x + b·y + c, v = d·x + e·y + f) and edge distance scales
  const aff = new Float64Array(nt * 6), dist = new Float64Array(nt * 9), bbox = new Float64Array(nt * 4);
  const ok = new Uint8Array(nt);
  for (let t = 0; t < nt; t++) {
    const i0 = T[t * 3]!, i1 = T[t * 3 + 1]!, i2 = T[t * 3 + 2]!;
    const x0 = D[i0 * 2]!, y0 = D[i0 * 2 + 1]!, x1 = D[i1 * 2]!, y1 = D[i1 * 2 + 1]!, x2 = D[i2 * 2]!, y2 = D[i2 * 2 + 1]!;
    const det = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    if (Math.abs(det) < 1e-9) continue;
    ok[t] = 1;
    // barycentric λ1 = ((y2-y0)(x-x0) - (x2-x0)(y-y0)) / det, λ2 = (-(y1-y0)(x-x0) + (x1-x0)(y-y0)) / det
    const a1 = (y2 - y0) / det, b1 = -(x2 - x0) / det, a2 = -(y1 - y0) / det, b2 = (x1 - x0) / det;
    const u0 = S[i0 * 2]!, v0 = S[i0 * 2 + 1]!, u1 = S[i1 * 2]!, v1 = S[i1 * 2 + 1]!, u2 = S[i2 * 2]!, v2 = S[i2 * 2 + 1]!;
    const du1 = u1 - u0, du2 = u2 - u0, dv1 = v1 - v0, dv2 = v2 - v0;
    aff[t * 6] = du1 * a1 + du2 * a2; aff[t * 6 + 1] = du1 * b1 + du2 * b2;
    aff[t * 6 + 2] = u0 - aff[t * 6]! * x0 - aff[t * 6 + 1]! * y0;
    aff[t * 6 + 3] = dv1 * a1 + dv2 * a2; aff[t * 6 + 4] = dv1 * b1 + dv2 * b2;
    aff[t * 6 + 5] = v0 - aff[t * 6 + 3]! * x0 - aff[t * 6 + 4]! * y0;
    // signed distances (pixels) to the three edges as linear functions: d = p·x + q·y + r (positive inside)
    const edges: [number, number, number, number][] = [[x1, y1, x2, y2], [x2, y2, x0, y0], [x0, y0, x1, y1]];
    const s = det > 0 ? 1 : -1;
    edges.forEach(([ax, ay, bx, by], e) => {
      const len = Math.hypot(bx - ax, by - ay) || 1;
      const p = (-(by - ay) / len) * s, q = ((bx - ax) / len) * s;
      dist[t * 9 + e * 3] = p; dist[t * 9 + e * 3 + 1] = q; dist[t * 9 + e * 3 + 2] = -(p * ax + q * ay);
    });
    bbox[t * 4] = Math.min(x0, x1, x2); bbox[t * 4 + 1] = Math.min(y0, y1, y2); bbox[t * 4 + 2] = Math.max(x0, x1, x2); bbox[t * 4 + 3] = Math.max(y0, y1, y2);
  }
  let all: Rect | null = null;
  {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let t = 0; t < nt; t++) if (ok[t]) { x0 = Math.min(x0, bbox[t * 4]!); y0 = Math.min(y0, bbox[t * 4 + 1]!); x1 = Math.max(x1, bbox[t * 4 + 2]!); y1 = Math.max(y1, bbox[t * 4 + 3]!); }
    if (x1 < x0) return out;
    all = { x: Math.floor(x0) - 1, y: Math.floor(y0) - 1, w: Math.ceil(x1) - Math.floor(x0) + 3, h: Math.ceil(y1) - Math.floor(y0) + 3 };
  }
  if (opts.clip) all = rectIntersect(all, opts.clip);
  if (!all) return out;
  const run = (blk: Rect, tris: number[]): void => {
    // source region of the triangles touching this block
    let u0 = Infinity, v0 = Infinity, u1 = -Infinity, v1 = -Infinity;
    for (const t of tris) for (let k = 0; k < 3; k++) {
      const i = T[t * 3 + k]!;
      u0 = Math.min(u0, S[i * 2]!); v0 = Math.min(v0, S[i * 2 + 1]!); u1 = Math.max(u1, S[i * 2]!); v1 = Math.max(v1, S[i * 2 + 1]!);
    }
    const need = rectIntersect({ x: Math.floor(u0) - 3, y: Math.floor(v0) - 3, w: Math.ceil(u1) - Math.floor(u0) + 6, h: Math.ceil(v1) - Math.floor(v0) + 6 }, sb);
    if (!need) return;
    if (need.w * need.h > MAX_READ && blk.w > 16 && blk.h > 16) {
      const hw = Math.floor(blk.w / 2), hh = Math.floor(blk.h / 2);
      for (const b of [{ x: blk.x, y: blk.y, w: hw, h: hh }, { x: blk.x + hw, y: blk.y, w: blk.w - hw, h: hh }, { x: blk.x, y: blk.y + hh, w: hw, h: blk.h - hh }, { x: blk.x + hw, y: blk.y + hh, w: blk.w - hw, h: blk.h - hh }]) run(b, tris.filter((t) => overlaps(t, b)));
      return;
    }
    const sampler = makeSampler(rasterSource(src, need), method);
    const px = new Float32Array(blk.w * blk.h * 4), best = new Float32Array(blk.w * blk.h).fill(-Infinity);
    const written = new Uint8Array(blk.w * blk.h);
    // pass 1: pixel centers inside triangles, in draw order (later wins); pass 2: one pixel of fringe outside the mesh
    for (let pass = 0; pass < 2; pass++) {
      for (const t of tris) {
        const g = pass ? 1 : 0;
        const xa = Math.max(blk.x, Math.floor(bbox[t * 4]! - g)), xb = Math.min(blk.x + blk.w - 1, Math.ceil(bbox[t * 4 + 2]! + g));
        const ya = Math.max(blk.y, Math.floor(bbox[t * 4 + 1]! - g)), yb = Math.min(blk.y + blk.h - 1, Math.ceil(bbox[t * 4 + 3]! + g));
        const o = t * 9, A = t * 6;
        for (let y = ya; y <= yb; y++) {
          const cy = y + 0.5;
          for (let x = xa; x <= xb; x++) {
            const cx = x + 0.5, i = (y - blk.y) * blk.w + (x - blk.x);
            const d = Math.min(dist[o]! * cx + dist[o + 1]! * cy + dist[o + 2]!, dist[o + 3]! * cx + dist[o + 4]! * cy + dist[o + 5]!, dist[o + 6]! * cx + dist[o + 7]! * cy + dist[o + 8]!);
            if (pass === 0) { if (d < -1e-7) continue; written[i] = 1; }
            else { if (written[i] || d < -1 || d <= best[i]!) continue; best[i] = d; }
            sampler(aff[A]! * cx + aff[A + 1]! * cy + aff[A + 2]!, aff[A + 3]! * cx + aff[A + 4]! * cy + aff[A + 5]!, px, i * 4);
          }
        }
      }
    }
    out.write(blk.x, blk.y, blk.w, blk.h, fromPremul(px, src.depth === 32));
  };
  const overlaps = (t: number, b: Rect): boolean => bbox[t * 4]! - 1 < b.x + b.w && bbox[t * 4 + 2]! + 1 > b.x && bbox[t * 4 + 1]! - 1 < b.y + b.h && bbox[t * 4 + 3]! + 1 > b.y;
  for (const blk of tileBlocks(all)) {
    const tris = order.filter((t) => ok[t] && overlaps(t, blk));
    if (tris.length) run(blk, tris);
  }
  return out;
}

/** A regular grid mesh over a rectangle (cols × rows cells, two triangles each) with a mapping for destination points. */
export function gridMesh(r: Rect, cols: number, rows: number, map: (x: number, y: number) => Pt): TriMesh {
  const n = (cols + 1) * (rows + 1);
  const src = new Float64Array(n * 2), dst = new Float64Array(n * 2), tris: number[] = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const k = j * (cols + 1) + i, x = r.x + (r.w * i) / cols, y = r.y + (r.h * j) / rows;
    src[k * 2] = x; src[k * 2 + 1] = y;
    const [u, v] = map(x, y);
    dst[k * 2] = u; dst[k * 2 + 1] = v;
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const a = j * (cols + 1) + i, b = a + 1, c = a + cols + 1, d = c + 1;
    tris.push(a, b, d, a, d, c);
  }
  return { src, dst, tris: Uint32Array.from(tris) };
}
