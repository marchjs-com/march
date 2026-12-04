// Auto-align layers. Translation by phase correlation on downscaled luminance (FFT); rotation, scale and perspective by
// matching Harris corners with oriented, normalized patch descriptors and a RANSAC fit (similarity, homography).
// Projections: auto (homography when it is well supported, else similarity), perspective, cylindrical (layers are
// projected on a cylinder first, then aligned by translation, for wide panoramas) and reposition (translation only).
// The layers are transformed in one history step.

import type { ImageDocument } from "../document.ts";
import { hasRaster, type Layer } from "../layers.ts";
import { blurPlane } from "../alpha.ts";
import { renderRegion } from "../composite.ts";
import type { Rect } from "../tiles.ts";
import { apply, chain, fitHomography, fitSimilarity, invert, scale, translate, type Mat3, type Pt } from "./matrix.ts";
import { mapLayer } from "./geometry.ts";
import { renderWarp } from "./warp.ts";
import { replaceRaster } from "./resample.ts";

/** Alignment projection. @tr Hizalama izdüşümü. */
export type AlignProjection = "auto" | "perspective" | "cylindrical" | "reposition";

// ——— FFT ———

/** In-place radix-2 complex FFT (n a power of two). `inverse` scales by 1/n. */
export function fft(re: Float64Array, im: Float64Array, inverse = false): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { let t = re[i]!; re[i] = re[j]!; re[j] = t; t = im[i]!; im[i] = im[j]!; im[j] = t; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = ((inverse ? 2 : -2) * Math.PI) / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2;
        const xr = re[b]! * cr - im[b]! * ci, xi = re[b]! * ci + im[b]! * cr;
        re[b] = re[a]! - xr; im[b] = im[a]! - xi; re[a]! += xr; im[a]! += xi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
  if (inverse) for (let i = 0; i < n; i++) { re[i]! /= n; im[i]! /= n; }
}

/** 2D FFT of a w × h complex image (both powers of two). */
export function fft2(re: Float64Array, im: Float64Array, w: number, h: number, inverse = false): void {
  const rr = new Float64Array(w), ri = new Float64Array(w);
  for (let y = 0; y < h; y++) {
    rr.set(re.subarray(y * w, y * w + w)); ri.set(im.subarray(y * w, y * w + w));
    fft(rr, ri, inverse);
    re.set(rr, y * w); im.set(ri, y * w);
  }
  const cr = new Float64Array(h), ci = new Float64Array(h);
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) { cr[y] = re[y * w + x]!; ci[y] = im[y * w + x]!; }
    fft(cr, ci, inverse);
    for (let y = 0; y < h; y++) { re[y * w + x] = cr[y]!; im[y * w + x] = ci[y]!; }
  }
}

const pow2 = (n: number): number => { let p = 1; while (p < n) p <<= 1; return p; };

/**
 * Phase correlation: the shift (dx, dy) such that b(x, y) ≈ a(x − dx, y − dy), with sub-pixel refinement and the
 * correlation peak (0–1, confidence). Planes are w × h luminance.
 */
export function phaseCorrelate(a: Float32Array, b: Float32Array, w: number, h: number): { dx: number; dy: number; peak: number } {
  const W = pow2(w), H = pow2(h), n = W * H;
  const ar = new Float64Array(n), ai = new Float64Array(n), br = new Float64Array(n), bi = new Float64Array(n);
  // mean-removed with a Hann window against edge effects
  let ma = 0, mb = 0;
  for (let i = 0; i < w * h; i++) { ma += a[i]!; mb += b[i]!; }
  ma /= w * h; mb /= w * h;
  for (let y = 0; y < h; y++) {
    const wy = 0.5 - 0.5 * Math.cos((2 * Math.PI * (y + 0.5)) / h);
    for (let x = 0; x < w; x++) {
      const wx = 0.5 - 0.5 * Math.cos((2 * Math.PI * (x + 0.5)) / w), k = wx * wy;
      ar[y * W + x] = (a[y * w + x]! - ma) * k; br[y * W + x] = (b[y * w + x]! - mb) * k;
    }
  }
  fft2(ar, ai, W, H); fft2(br, bi, W, H);
  // R = B · conj(A) / |B · conj(A)|  → peak at +shift
  for (let i = 0; i < n; i++) {
    const r = br[i]! * ar[i]! + bi[i]! * ai[i]!, im = bi[i]! * ar[i]! - br[i]! * ai[i]!, m = Math.hypot(r, im) || 1;
    ar[i] = r / m; ai[i] = im / m;
  }
  fft2(ar, ai, W, H, true);
  let best = 0, bv = -Infinity;
  for (let i = 0; i < n; i++) if (ar[i]! > bv) { bv = ar[i]!; best = i; }
  const px = best % W, py = Math.floor(best / W);
  const at = (x: number, y: number): number => ar[(((y % H) + H) % H) * W + (((x % W) + W) % W)]!;
  const sub = (l: number, c: number, r: number): number => { const d = l - 2 * c + r; return d ? (0.5 * (l - r)) / d : 0; };
  let dx = px + sub(at(px - 1, py), bv, at(px + 1, py)), dy = py + sub(at(px, py - 1), bv, at(px, py + 1));
  if (dx > W / 2) dx -= W;
  if (dy > H / 2) dy -= H;
  return { dx, dy, peak: bv };
}

// ——— corners and descriptors ———

export interface Feature { x: number; y: number; angle: number; d: Float32Array }

/** Harris corners (strongest `max`, spread over a grid so they cover the image). */
export function harris(img: Float32Array, w: number, h: number, max = 400, k = 0.04): Pt[] {
  const ix = new Float32Array(w * h), iy = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; ix[i] = (img[i + 1]! - img[i - 1]!) / 2; iy[i] = (img[i + w]! - img[i - w]!) / 2; }
  const xx = new Float32Array(w * h), yy = new Float32Array(w * h), xy = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) { xx[i] = ix[i]! * ix[i]!; yy[i] = iy[i]! * iy[i]!; xy[i] = ix[i]! * iy[i]!; }
  blurPlane(xx, w, h, 3); blurPlane(yy, w, h, 3); blurPlane(xy, w, h, 3);
  const R = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) { const a = xx[i]!, b = yy[i]!, c = xy[i]!; R[i] = a * b - c * c - k * (a + b) * (a + b); }
  const cand: [number, number, number][] = [], B = 12;
  for (let y = B; y < h - B; y++) for (let x = B; x < w - B; x++) {
    const v = R[y * w + x]!;
    if (v <= 1e-7) continue;
    let peak = true;
    for (let dy = -2; dy <= 2 && peak; dy++) for (let dx = -2; dx <= 2; dx++) if ((dx || dy) && R[(y + dy) * w + x + dx]! > v) { peak = false; break; }
    if (peak) cand.push([x, y, v]);
  }
  // keep the best few per cell of an 8×8 grid, then the best overall
  const cells = new Map<number, [number, number, number][]>();
  for (const c of cand) { const key = Math.floor((c[1] * 8) / h) * 8 + Math.floor((c[0] * 8) / w); (cells.get(key) ?? cells.set(key, []).get(key)!).push(c); }
  const per = Math.max(2, Math.ceil(max / 48)), out: [number, number, number][] = [];
  for (const list of cells.values()) out.push(...list.sort((a, b) => b[2] - a[2]).slice(0, per));
  return out.sort((a, b) => b[2] - a[2]).slice(0, max).map(([x, y]) => [x, y]);
}

/** Oriented 8×8 patch descriptors (zero mean, unit length) around corners on a smoothed image. */
export function describe(img: Float32Array, w: number, h: number, pts: Pt[]): Feature[] {
  const sm = img.slice();
  blurPlane(sm, w, h, 2);
  const at = (x: number, y: number): number => {
    const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
    const g = (a: number, b: number): number => sm[Math.min(h - 1, Math.max(0, b)) * w + Math.min(w - 1, Math.max(0, a))]!;
    return g(i, j) * (1 - fx) * (1 - fy) + g(i + 1, j) * fx * (1 - fy) + g(i, j + 1) * (1 - fx) * fy + g(i + 1, j + 1) * fx * fy;
  };
  const out: Feature[] = [];
  for (const [x, y] of pts) {
    let gx = 0, gy = 0;
    for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
      if (dx * dx + dy * dy > 36) continue;
      gx += at(x + dx + 1, y + dy) - at(x + dx - 1, y + dy); gy += at(x + dx, y + dy + 1) - at(x + dx, y + dy - 1);
    }
    const angle = Math.atan2(gy, gx), c = Math.cos(angle), s = Math.sin(angle);
    const d = new Float32Array(64);
    let mean = 0;
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
      const u = (i - 3.5) * 1.5, v = (j - 3.5) * 1.5;
      d[j * 8 + i] = at(x + u * c - v * s, y + u * s + v * c); mean += d[j * 8 + i]!;
    }
    mean /= 64;
    let n = 0;
    for (let i = 0; i < 64; i++) { d[i]! -= mean; n += d[i]! * d[i]!; }
    n = Math.sqrt(n);
    if (n < 1e-4) continue;
    for (let i = 0; i < 64; i++) d[i]! /= n;
    out.push({ x, y, angle, d });
  }
  return out;
}

/** Mutual nearest neighbors with Lowe's ratio test: pairs [index in a, index in b]. */
export function matchFeatures(a: Feature[], b: Feature[], ratio = 0.8): [number, number][] {
  const best = (f: Feature, list: Feature[]): [number, number] => {
    let b1 = -1, d1 = Infinity, d2 = Infinity;
    list.forEach((g, i) => {
      let d = 0;
      for (let k = 0; k < 64; k++) { const t = f.d[k]! - g.d[k]!; d += t * t; }
      if (d < d1) { d2 = d1; d1 = d; b1 = i; } else if (d < d2) d2 = d;
    });
    return [b1, d1 < ratio * ratio * d2 ? d1 : Infinity];
  };
  const out: [number, number][] = [];
  a.forEach((f, i) => {
    const [j, d] = best(f, b);
    if (j < 0 || !Number.isFinite(d)) return;
    if (best(b[j]!, a)[0] === i) out.push([i, j]);
  });
  return out;
}

/** RANSAC over correspondences: model "translation" | "similarity" | "homography". */
export function ransac(src: Pt[], dst: Pt[], model: "translation" | "similarity" | "homography", thresh = 2.5, iters = 600): { m: Mat3; inliers: number } | null {
  const need = model === "translation" ? 1 : model === "similarity" ? 2 : 4;
  if (src.length < need) return null;
  const fit = (s: Pt[], d: Pt[]): Mat3 | null => {
    if (model === "translation") {
      let tx = 0, ty = 0;
      for (let i = 0; i < s.length; i++) { tx += d[i]![0] - s[i]![0]; ty += d[i]![1] - s[i]![1]; }
      return translate(tx / s.length, ty / s.length);
    }
    return model === "similarity" ? fitSimilarity(s, d) : fitHomography(s, d);
  };
  let seed = 12345;
  const rnd = (n: number): number => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return (seed >>> 8) % n; };
  let best: Mat3 | null = null, bestIn: number[] = [];
  for (let it = 0; it < iters; it++) {
    const pick = new Set<number>();
    while (pick.size < need) pick.add(rnd(src.length));
    const idx = [...pick], m = fit(idx.map((i) => src[i]!), idx.map((i) => dst[i]!));
    if (!m) continue;
    const ins: number[] = [];
    for (let i = 0; i < src.length; i++) { const [x, y] = apply(m, src[i]![0], src[i]![1]); if (Math.hypot(x - dst[i]![0], y - dst[i]![1]) <= thresh) ins.push(i); }
    if (ins.length > bestIn.length) { bestIn = ins; best = m; }
  }
  if (!best || bestIn.length < need) return null;
  const refit = fit(bestIn.map((i) => src[i]!), bestIn.map((i) => dst[i]!)) ?? best;
  return { m: refit, inliers: bestIn.length };
}

// ——— layer luminance ———

/** Downscaled luminance of a layer's pixels over the document (alpha-weighted on mid gray), max side `size`. */
export function layerLuma(doc: ImageDocument, l: Layer, size = 384): { img: Float32Array; w: number; h: number; k: number } {
  const k = Math.min(1, size / Math.max(doc.width, doc.height));
  const w = Math.max(8, Math.round(doc.width * k)), h = Math.max(8, Math.round(doc.height * k));
  const r: Rect = { x: 0, y: 0, w: doc.width, h: doc.height };
  const px = hasRaster(l) ? l.raster.read(r.x, r.y, r.w, r.h) : renderRegion(doc, r, { solo: l.id });
  const img = new Float32Array(w * h), cnt = new Float32Array(w * h);
  for (let y = 0; y < doc.height; y++) {
    const ty = Math.min(h - 1, Math.floor(y * k));
    for (let x = 0; x < doc.width; x++) {
      const i = (y * doc.width + x) * 4, t = ty * w + Math.min(w - 1, Math.floor(x * k)), a = px[i + 3]!;
      img[t]! += (0.299 * px[i]! + 0.587 * px[i + 1]! + 0.114 * px[i + 2]!) * a + 0.5 * (1 - a); cnt[t]! += 1;
    }
  }
  for (let i = 0; i < img.length; i++) img[i]! /= cnt[i]! || 1;
  return { img, w, h, k };
}

/** Cylindrical projection of document points about the center (focal length in pixels). */
export function cylindrical(cx: number, cy: number, f: number): (x: number, y: number) => Pt {
  return (x, y) => { const dx = x - cx; return [cx + f * Math.atan(dx / f), cy + ((y - cy) * f) / Math.hypot(dx, f)]; };
}

/** The matrix taking layer `mov` onto `ref` (document pixels), or null when no reliable match. */
export function estimateAlignment(a: { img: Float32Array; w: number; h: number; k: number }, b: { img: Float32Array; w: number; h: number; k: number }, projection: AlignProjection): Mat3 | null {
  const k = a.k;
  const up = (m: Mat3): Mat3 => chain(scale(1 / k), m, scale(k));
  if (projection === "reposition" || projection === "cylindrical") {
    const pc = phaseCorrelate(a.img, b.img, a.w, a.h);
    // b(x) = a(x − d): move b by −d onto a
    if (pc.peak > 0.03) return up(translate(-pc.dx, -pc.dy));
  }
  const fa = describe(a.img, a.w, a.h, harris(a.img, a.w, a.h)), fb = describe(b.img, b.w, b.h, harris(b.img, b.w, b.h));
  const pairs = matchFeatures(fb, fa);
  const src = pairs.map(([i]) => [fb[i]!.x, fb[i]!.y] as Pt), dst = pairs.map(([, j]) => [fa[j]!.x, fa[j]!.y] as Pt);
  if (projection === "reposition" || projection === "cylindrical") { const r = ransac(src, dst, "translation"); return r ? up(r.m) : null; }
  const sim = ransac(src, dst, "similarity");
  if (projection === "perspective" || projection === "auto") {
    const hom = ransac(src, dst, "homography");
    if (hom && (projection === "perspective" || (hom.inliers >= 12 && (!sim || hom.inliers > sim.inliers * 1.15)))) return up(hom.m);
  }
  return sim ? up(sim.m) : null;
}

/**
 * Auto-align layers onto the first (reference) layer in one history step. Returns the matrices used per layer id
 * (null where no match was found).
 */
export function autoAlign(doc: ImageDocument, ids: string[], projection: AlignProjection = "auto", o: { method?: "bilinear" | "bicubic" | undefined; reference?: string | undefined } = {}): Map<string, Mat3 | null> {
  const layers = ids.map((id) => doc.find(id)).filter((l): l is Layer => !!l && hasRaster(l));
  const result = new Map<string, Mat3 | null>();
  if (layers.length < 2) return result;
  const ref = layers.find((l) => l.id === o.reference) ?? layers[0]!;
  doc.change("Auto-Align Layers", () => {
    if (projection === "cylindrical") {
      const f = Math.max(doc.width, doc.height), map = cylindrical(doc.width / 2, doc.height / 2, f);
      for (const l of layers) if (hasRaster(l)) replaceRaster(l.raster, renderWarp(l.raster, l.raster.tileBounds() ?? doc.bounds, map, { method: o.method }));
    }
    const lr = layerLuma(doc, ref);
    for (const l of layers) {
      if (l === ref) continue;
      const m = estimateAlignment(lr, layerLuma(doc, l), projection);
      result.set(l.id, m);
      if (m && invert(m)) mapLayer(doc, l, m, { method: o.method ?? "bicubic" });
    }
  }, "align");
  return result;
}
