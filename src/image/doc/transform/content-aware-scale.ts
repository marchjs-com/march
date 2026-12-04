// Content-aware scale of a layer: march/image's seam carver (march/image/ops/seam-carve) with a per-pixel keep mask
// from a protect plane (an alpha channel) and the "protect skin tones" option. Amount 0–100 % blends with a normal
// bilinear scale.

import type { ImageDocument } from "../document.ts";
import type { Layer } from "../layers.ts";
import type { Rect } from "../tiles.ts";
import { sampleRect, toPremul, fromPremul } from "./resample.ts";
import { seamCarveMasked } from "../../ops/seam-carve.ts";
import { clamp } from "../../../core/util.ts";

export interface CasOptions {
  /** 0–1 per pixel: protected content (an alpha channel). */
  protect?: Float32Array | null | undefined;
  /** Keep skin tones (seams avoid them). */
  skin?: boolean | undefined;
  /** 0–100: content-aware share (0 = normal scale). Default 100. */
  amount?: number | undefined;
}

/** Rough skin tone test on straight RGB 0–1 (YCbCr box), soft. */
export function skinLikelihood(r: number, g: number, b: number): number {
  const y = 0.299 * r + 0.587 * g + 0.114 * b, cb = 0.5 - 0.168736 * r - 0.331264 * g + 0.5 * b, cr = 0.5 + 0.5 * r - 0.418688 * g - 0.081312 * b;
  if (y < 0.2) return 0;
  const dcb = Math.max(0, Math.abs(cb * 255 - 102) - 25) / 15, dcr = Math.max(0, Math.abs(cr * 255 - 153) - 20) / 15;
  return Math.max(0, 1 - Math.hypot(dcb, dcr));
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
  const amount = clamp(o.amount ?? 100, 0, 100) / 100;
  const normal = amount < 1 ? scaleBuffer(px, w, h, nw, nh) : null;
  if (amount <= 0) return normal!;
  // the seams themselves are march/image's seam carver; this layer adds the per-pixel protection (an alpha channel,
  // skin tones) and the blend with a plain scale
  const prot = o.protect ?? null, skin = !!o.skin, keep = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) keep[i] = (prot && prot[i]! >= 0.5) || (skin && skinLikelihood(px[i * 4]!, px[i * 4 + 1]!, px[i * 4 + 2]!) >= 0.5) ? 1 : 0;
  const carved = seamCarveMasked({ width: w, height: h, data: px, space: "srgb" }, nw === w ? 0 : nw, nh === h ? 0 : nh, keep).data, cur = carved === px ? px.slice() : carved;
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
