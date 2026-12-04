// Auto-blend layers. Panorama: each pixel goes to the layer it lies deepest inside (distance transform of each layer's
// coverage — a cheap stand-in for a graph cut that puts seams far from layer edges); "seamless tones" adds multiband
// (Laplacian pyramid) blending across the seams. Stack (focus stacking): a per-pixel sharpness map (absolute Laplacian
// of luminance, smoothed) picks the sharpest layer. Results are layer masks on the existing layers (non-destructive;
// with seamless tones the layers' pixels under their masks carry the blended colors), one history step.

import type { ImageDocument } from "../document.ts";
import { hasRaster, type Layer } from "../layers.ts";
import { blurPlane, distanceTo } from "../alpha.ts";
import { Mask } from "../tiles.ts";

export interface AutoBlendOptions {
  method: "panorama" | "stack";
  /** Seamless tones and colors (multiband blending). Default true. */
  seamless?: boolean | undefined;
  /** Softening of the mask edges in pixels (stack). Default 2. */
  soften?: number | undefined;
}

/** Turn per-layer weights (bottom first) into masks for normal stacking: top mask = w / Σ(w of it and below). */
export function weightsToMasks(weights: Float32Array[], w: number, h: number): Mask[] {
  const n = weights.length, acc = new Float32Array(w * h), out: Mask[] = [];
  for (let l = 0; l < n; l++) {
    const m = new Mask(w, h), W = weights[l]!;
    for (let i = 0; i < w * h; i++) {
      acc[i]! += W[i]!;
      m.data[i] = acc[i]! > 1e-6 ? Math.round(Math.min(1, W[i]! / acc[i]!) * 255) : l === 0 ? 255 : 0;
    }
    out.push(m);
  }
  return out;
}

function luminance(px: Float32Array, n: number): Float32Array {
  const y = new Float32Array(n);
  for (let i = 0; i < n; i++) y[i] = 0.299 * px[i * 4]! + 0.587 * px[i * 4 + 1]! + 0.114 * px[i * 4 + 2]!;
  return y;
}

/** Sharpness per pixel: |Laplacian| of luminance, smoothed. */
export function sharpnessMap(px: Float32Array, w: number, h: number, radius = 4): Float32Array {
  const L = luminance(px, w * h), s = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    s[i] = Math.abs(4 * L[i]! - L[i - 1]! - L[i + 1]! - L[i - w]! - L[i + w]!) * px[i * 4 + 3]!;
  }
  return blurPlane(s, w, h, radius);
}

// ——— multiband blending ———

/** 5-tap binomial reduce / expand on RGBA planes (Burt–Adelson pyramids). */
function reduce(p: Float32Array, w: number, h: number, ch: number): { p: Float32Array; w: number; h: number } {
  const K = [1, 4, 6, 4, 1], nw = Math.max(1, Math.ceil(w / 2)), nh = Math.max(1, Math.ceil(h / 2)), tmp = new Float32Array(nw * h * ch), o = new Float32Array(nw * nh * ch);
  for (let y = 0; y < h; y++) for (let x = 0; x < nw; x++) for (let c = 0; c < ch; c++) {
    let s = 0;
    for (let k = -2; k <= 2; k++) s += K[k + 2]! * p[(y * w + Math.min(w - 1, Math.max(0, 2 * x + k))) * ch + c]!;
    tmp[(y * nw + x) * ch + c] = s / 16;
  }
  for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) for (let c = 0; c < ch; c++) {
    let s = 0;
    for (let k = -2; k <= 2; k++) s += K[k + 2]! * tmp[(Math.min(h - 1, Math.max(0, 2 * y + k)) * nw + x) * ch + c]!;
    o[(y * nw + x) * ch + c] = s / 16;
  }
  return { p: o, w: nw, h: nh };
}
function expand(p: Float32Array, w: number, h: number, W: number, H: number, ch: number): Float32Array {
  const o = new Float32Array(W * H * ch);
  for (let y = 0; y < H; y++) {
    const fy = (y + 0.5) / 2 - 0.5, y0 = Math.max(0, Math.min(h - 1, Math.floor(fy))), y1 = Math.min(h - 1, y0 + 1), ay = Math.max(0, Math.min(1, fy - y0));
    for (let x = 0; x < W; x++) {
      const fx = (x + 0.5) / 2 - 0.5, x0 = Math.max(0, Math.min(w - 1, Math.floor(fx))), x1 = Math.min(w - 1, x0 + 1), ax = Math.max(0, Math.min(1, fx - x0));
      for (let c = 0; c < ch; c++) {
        const a = p[(y0 * w + x0) * ch + c]! * (1 - ax) + p[(y0 * w + x1) * ch + c]! * ax, b = p[(y1 * w + x0) * ch + c]! * (1 - ax) + p[(y1 * w + x1) * ch + c]! * ax;
        o[(y * W + x) * ch + c] = a * (1 - ay) + b * ay;
      }
    }
  }
  return o;
}

/** Blend straight RGB images by hard label weights with Laplacian pyramids; returns straight RGBA (alpha = coverage). */
export function multibandBlend(images: Float32Array[], weights: Float32Array[], w: number, h: number, levels = 5): Float32Array {
  const lv = Math.max(1, Math.min(levels, Math.floor(Math.log2(Math.min(w, h))) - 2));
  const sizes: [number, number][] = [[w, h]];
  for (let i = 1; i < lv; i++) { const [pw, ph] = sizes[i - 1]!; sizes.push([Math.max(1, Math.ceil(pw / 2)), Math.max(1, Math.ceil(ph / 2))]); }
  const blended: Float32Array[] = sizes.map(([sw, sh]) => new Float32Array(sw * sh * 4));
  const wl: Float32Array[] = sizes.map(([sw, sh]) => new Float32Array(sw * sh));
  for (let k = 0; k < images.length; k++) {
    // premultiplied color + coverage as the 4th channel, so empty areas do not bleed
    let g: Float32Array = images[k]!.slice();
    for (let i = 0; i < w * h; i++) { const a = g[i * 4 + 3]!; g[i * 4]! *= a; g[i * 4 + 1]! *= a; g[i * 4 + 2]! *= a; }
    let m: Float32Array = weights[k]!.slice(), gw = w, gh = h;
    for (let l = 0; l < lv; l++) {
      const [sw, sh] = sizes[l]!;
      let lap: Float32Array, next: { p: Float32Array; w: number; h: number } | null = null, nm: { p: Float32Array } | null = null;
      if (l < lv - 1) {
        next = reduce(g, gw, gh, 4); nm = reduce(m, gw, gh, 1);
        const e = expand(next.p, next.w, next.h, gw, gh, 4);
        lap = new Float32Array(g.length);
        for (let i = 0; i < g.length; i++) lap[i] = g[i]! - e[i]!;
      } else lap = g;
      const B = blended[l]!, WL = wl[l]!;
      for (let i = 0; i < sw * sh; i++) { const wt = m[i]!; WL[i]! += wt; for (let c = 0; c < 4; c++) B[i * 4 + c]! += lap[i * 4 + c]! * wt; }
      if (next && nm) { g = next.p; m = nm.p; gw = next.w; gh = next.h; }
    }
  }
  for (let l = 0; l < lv; l++) { const B = blended[l]!, WL = wl[l]!; for (let i = 0; i < WL.length; i++) if (WL[i]! > 1e-6) for (let c = 0; c < 4; c++) B[i * 4 + c]! /= WL[i]!; }
  // collapse
  let cur = blended[lv - 1]!;
  for (let l = lv - 2; l >= 0; l--) {
    const [sw, sh] = sizes[l]!, [pw, ph] = sizes[l + 1]!;
    const e = expand(cur, pw, ph, sw, sh, 4), B = blended[l]!;
    for (let i = 0; i < e.length; i++) e[i]! += B[i]!;
    cur = e;
  }
  const sum = cur;
  for (let i = 0; i < w * h; i++) {
    const a = Math.max(0, Math.min(1, sum[i * 4 + 3]!));
    for (let c = 0; c < 3; c++) sum[i * 4 + c] = a > 1e-6 ? Math.max(0, Math.min(1, sum[i * 4 + c]! / a)) : 0;
    sum[i * 4 + 3] = a;
  }
  return sum;
}

/** Auto-blend layers (ids bottom to top, as stacked). One history step. Returns the masks made. */
export function autoBlend(doc: ImageDocument, ids: string[], o: AutoBlendOptions): Mask[] {
  const order = doc.all().map((l) => l.id);
  const layers = ids.map((id) => doc.find(id)).filter((l): l is Layer & { raster: import("../tiles.ts").TiledRaster } => !!l && hasRaster(l)).sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  if (layers.length < 2) return [];
  const W = doc.width, H = doc.height, n = W * H;
  const px = layers.map((l) => l.raster.read(0, 0, W, H));
  const weights: Float32Array[] = [];
  if (o.method === "stack") {
    const sharp = px.map((p) => sharpnessMap(p, W, H));
    for (let k = 0; k < layers.length; k++) weights.push(new Float32Array(n));
    for (let i = 0; i < n; i++) {
      let best = 0, bv = -1;
      for (let k = 0; k < layers.length; k++) if (px[k]![i * 4 + 3]! > 0.5 && sharp[k]![i]! > bv) { bv = sharp[k]![i]!; best = k; }
      weights[best]![i] = 1;
    }
    for (const w of weights) blurPlane(w, W, H, o.soften ?? 2);
  } else {
    // panorama: the label of a pixel is the layer it is deepest inside
    const depth = px.map((p) => distanceTo((i) => p[i * 4 + 3]! < 0.5, W, H));
    for (let k = 0; k < layers.length; k++) weights.push(new Float32Array(n));
    for (let i = 0; i < n; i++) {
      let best = -1, bv = 0;
      for (let k = 0; k < layers.length; k++) if (depth[k]![i]! > bv) { bv = depth[k]![i]!; best = k; }
      if (best >= 0) weights[best]![i] = 1;
    }
  }
  const masks = weightsToMasks(weights, W, H);
  doc.change("Auto-Blend Layers", () => {
    if (o.method === "panorama" && o.seamless !== false) {
      const res = multibandBlend(px, weights, W, H);
      // each layer carries the blended colors under its own label; its alpha stays
      for (let k = 0; k < layers.length; k++) {
        const p = px[k]!, wk = weights[k]!;
        let any = false;
        for (let i = 0; i < n; i++) if (wk[i]! > 0 && p[i * 4 + 3]! > 0) { any = true; for (let c = 0; c < 3; c++) p[i * 4 + c] = res[i * 4 + c]!; }
        if (any) layers[k]!.raster.write(0, 0, W, H, p);
      }
    }
    layers.forEach((l, k) => { l.mask = { mask: masks[k]!, enabled: true, linked: true, density: 1, feather: 0 }; });
  }, "blend");
  return masks;
}
