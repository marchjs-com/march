// Content-aware scale: seam carving. Energy is the gradient magnitude of luminance and alpha; a protect plane (from an
// alpha channel) and the "protect skin tones" option make seams avoid those pixels. Shrinking removes the cheapest
// seams one at a time; growing finds the seams the same way and duplicates them (averaged with a neighbor). Width
// first, then height (on the transposed image). Amount 0–100 % blends with a normal bilinear scale.

import type { ImageDocument } from "../document.ts";
import type { Layer } from "../layers.ts";
import type { Rect } from "../tiles.ts";
import { sampleRect, toPremul, fromPremul } from "./resample.ts";

export interface CasOptions {
  /** 0–1 per pixel: protected content (an alpha channel). */
  protect?: Float32Array | null | undefined;
  /** Keep skin tones (seams avoid them). */
  skin?: boolean | undefined;
  /** 0–100: content-aware share (0 = normal scale). Default 100. */
  amount?: number | undefined;
}

const lum = (p: Float32Array, i: number): number => 0.299 * p[i]! + 0.587 * p[i + 1]! + 0.114 * p[i + 2]!;

/** Rough skin tone test on straight RGB 0–1 (YCbCr box), soft. */
export function skinLikelihood(r: number, g: number, b: number): number {
  const y = 0.299 * r + 0.587 * g + 0.114 * b, cb = 0.5 - 0.168736 * r - 0.331264 * g + 0.5 * b, cr = 0.5 + 0.5 * r - 0.418688 * g - 0.081312 * b;
  if (y < 0.2) return 0;
  const dcb = Math.max(0, Math.abs(cb * 255 - 102) - 25) / 15, dcr = Math.max(0, Math.abs(cr * 255 - 153) - 20) / 15;
  return Math.max(0, 1 - Math.hypot(dcb, dcr));
}

/** Energy per pixel (gradient magnitude), plus protection. */
export function seamEnergy(px: Float32Array, w: number, h: number, protect?: Float32Array | null, skin = false): Float32Array {
  const e = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, l = (yy: number, xx: number): number => { const k = (Math.min(h - 1, Math.max(0, yy)) * w + Math.min(w - 1, Math.max(0, xx))) * 4; return lum(px, k) * px[k + 3]!; };
    const a = (yy: number, xx: number): number => px[(Math.min(h - 1, Math.max(0, yy)) * w + Math.min(w - 1, Math.max(0, xx))) * 4 + 3]!;
    const gx = l(y, x + 1) - l(y, x - 1), gy = l(y + 1, x) - l(y - 1, x), ax = a(y, x + 1) - a(y, x - 1), ay = a(y + 1, x) - a(y - 1, x);
    let v = Math.abs(gx) + Math.abs(gy) + Math.abs(ax) + Math.abs(ay);
    if (protect) v += protect[y * w + x]! * 1000;
    if (skin) v += skinLikelihood(px[i]!, px[i + 1]!, px[i + 2]!) * 50;
    e[y * w + x] = v;
  }
  return e;
}

/** The cheapest vertical seam (one x per row) through an energy map. */
export function findSeam(e: Float32Array, w: number, h: number): Int32Array {
  const M = new Float64Array(w * h), seam = new Int32Array(h);
  for (let x = 0; x < w; x++) M[x] = e[x]!;
  for (let y = 1; y < h; y++) for (let x = 0; x < w; x++) {
    let m = M[(y - 1) * w + x]!;
    if (x > 0 && M[(y - 1) * w + x - 1]! < m) m = M[(y - 1) * w + x - 1]!;
    if (x < w - 1 && M[(y - 1) * w + x + 1]! < m) m = M[(y - 1) * w + x + 1]!;
    M[y * w + x] = e[y * w + x]! + m;
  }
  let bx = 0;
  for (let x = 1; x < w; x++) if (M[(h - 1) * w + x]! < M[(h - 1) * w + bx]!) bx = x;
  seam[h - 1] = bx;
  for (let y = h - 2; y >= 0; y--) {
    const px = seam[y + 1]!;
    let b = px;
    if (px > 0 && M[y * w + px - 1]! < M[y * w + b]!) b = px - 1;
    if (px < w - 1 && M[y * w + px + 1]! < M[y * w + b]!) b = px + 1;
    seam[y] = b;
  }
  return seam;
}

/** Remove `n` vertical seams. Also returns, per removed seam, the original column of each row (for growing). */
function carve(px: Float32Array, w: number, h: number, n: number, protect: Float32Array | null, skin: boolean): { px: Float32Array; w: number; seams: Int32Array[] } {
  let cur = px, cw = w, prot = protect;
  // original column index of each current pixel
  let idx = new Int32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) idx[y * w + x] = x;
  const seams: Int32Array[] = [];
  for (let s = 0; s < n && cw > 1; s++) {
    const e = seamEnergy(cur, cw, h, prot, skin), seam = findSeam(e, cw, h);
    const nw = cw - 1, next = new Float32Array(nw * h * 4), nidx = new Int32Array(nw * h), np = prot ? new Float32Array(nw * h) : null, orig = new Int32Array(h);
    for (let y = 0; y < h; y++) {
      const sx = seam[y]!;
      orig[y] = idx[y * cw + sx]!;
      next.set(cur.subarray(y * cw * 4, (y * cw + sx) * 4), y * nw * 4);
      next.set(cur.subarray((y * cw + sx + 1) * 4, (y + 1) * cw * 4), (y * nw + sx) * 4);
      nidx.set(idx.subarray(y * cw, y * cw + sx), y * nw); nidx.set(idx.subarray(y * cw + sx + 1, (y + 1) * cw), y * nw + sx);
      if (np && prot) { np.set(prot.subarray(y * cw, y * cw + sx), y * nw); np.set(prot.subarray(y * cw + sx + 1, (y + 1) * cw), y * nw + sx); }
    }
    seams.push(orig);
    cur = next; idx = nidx; cw = nw; prot = np;
  }
  return { px: cur, w: cw, seams };
}

/** Grow by duplicating the `n` cheapest seams of the original. */
function grow(px: Float32Array, w: number, h: number, n: number, protect: Float32Array | null, skin: boolean): Float32Array {
  const k = Math.min(n, w - 1);
  const { seams } = carve(px, w, h, k, protect, skin);
  const nw = w + k, out = new Float32Array(nw * h * 4);
  const dup = new Uint8Array(w);
  for (let y = 0; y < h; y++) {
    dup.fill(0);
    for (const s of seams) dup[s[y]!] = 1;
    let o = 0;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (dup[x]) {
        const j = (y * w + Math.min(w - 1, x + 1)) * 4;
        for (let c = 0; c < 4; c++) out[(y * nw + o) * 4 + c] = (px[i + c]! + px[j + c]!) / 2;
        o++;
      }
      for (let c = 0; c < 4; c++) out[(y * nw + o) * 4 + c] = px[i + c]!;
      o++;
    }
  }
  const rest = n - k;
  return rest > 0 ? grow(out, nw, h, rest, protect ? stretchPlane(protect, w, h, nw) : null, skin) : out;
}

const stretchPlane = (p: Float32Array, w: number, h: number, nw: number): Float32Array => {
  const o = new Float32Array(nw * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < nw; x++) o[y * nw + x] = p[y * w + Math.min(w - 1, Math.floor((x * w) / nw))]!;
  return o;
};

function transpose(px: Float32Array, w: number, h: number, ch: number): Float32Array {
  const o = new Float32Array(px.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < ch; c++) o[(x * h + y) * ch + c] = px[(y * w + x) * ch + c]!;
  return o;
}

function resizeWidth(px: Float32Array, w: number, h: number, nw: number, protect: Float32Array | null, skin: boolean): Float32Array {
  if (nw === w) return px;
  return nw < w ? carve(px, w, h, w - nw, protect, skin).px : grow(px, w, h, nw - w, protect, skin);
}

/** Plain bilinear scale of a straight RGBA buffer (premultiplied while sampling). */
export function scaleBuffer(px: Float32Array, w: number, h: number, nw: number, nh: number): Float32Array {
  const src = { data: toPremul(px.slice()), x: 0, y: 0, w, h, ch: 4, outside: 0 };
  const inv = [w / nw, 0, 0, 0, h / nh, 0, 0, 0, 1];
  // clamp at the borders: sample inside the image so edges stay opaque
  const out = sampleRect({ ...src, data: padEdge(src.data, w, h), x: -1, y: -1, w: w + 2, h: h + 2 }, inv, { x: 0, y: 0, w: nw, h: nh }, "bilinear");
  return fromPremul(out);
}
function padEdge(d: Float32Array, w: number, h: number): Float32Array {
  const W = w + 2, H = h + 2, o = new Float32Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const sx = Math.min(w - 1, Math.max(0, x - 1)), sy = Math.min(h - 1, Math.max(0, y - 1));
    o.set(d.subarray((sy * w + sx) * 4, (sy * w + sx) * 4 + 4), (y * W + x) * 4);
  }
  return o;
}

/** Content-aware scale of a straight RGBA buffer to nw × nh. */
export function contentAwareScale(px: Float32Array, w: number, h: number, nw: number, nh: number, o: CasOptions = {}): Float32Array {
  nw = Math.max(1, Math.round(nw)); nh = Math.max(1, Math.round(nh));
  const amount = Math.max(0, Math.min(100, o.amount ?? 100)) / 100;
  const normal = amount < 1 ? scaleBuffer(px, w, h, nw, nh) : null;
  if (amount <= 0) return normal!;
  const skin = !!o.skin;
  let prot = o.protect ?? null;
  // width
  let cur = resizeWidth(px, w, h, nw, prot, skin);
  if (prot && nw !== w) prot = stretchPlane(prot, w, h, nw);
  // height on the transposed image
  if (nh !== h) {
    const t = transpose(cur, nw, h, 4), tp = prot ? transpose(prot, nw, h, 1) : null;
    cur = transpose(resizeWidth(t, h, nw, nh, tp, skin), nh, nw, 4);
  }
  if (!normal) return cur;
  for (let i = 0; i < cur.length; i++) cur[i] = normal[i]! + (cur[i]! - normal[i]!) * amount;
  return cur;
}

/**
 * Content-aware scale a pixel layer's content into `to` (document pixels), one history step. `protectChannel` names an
 * alpha channel (id) whose white areas are kept.
 */
export function contentAwareScaleLayer(doc: ImageDocument, layer: Layer, to: Rect, o: CasOptions & { protectChannel?: string | undefined } = {}): boolean {
  if (layer.kind !== "pixel") return false;
  const b = layer.raster.bounds();
  if (!b || to.w < 1 || to.h < 1) return false;
  const px = layer.raster.read(b.x, b.y, b.w, b.h);
  let protect = o.protect ?? null;
  const ch = o.protectChannel ? doc.channels.find((c) => c.id === o.protectChannel) : null;
  if (ch) {
    protect = new Float32Array(b.w * b.h);
    for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) protect[y * b.w + x] = ch.mask.get(b.x + x, b.y + y) / 255;
  }
  const out = contentAwareScale(px, b.w, b.h, Math.round(to.w), Math.round(to.h), { ...o, protect });
  doc.change("Content-Aware Scale", () => {
    layer.raster.clear();
    layer.raster.write(Math.round(to.x), Math.round(to.y), Math.round(to.w), Math.round(to.h), out);
  }, "transform");
  return true;
}
