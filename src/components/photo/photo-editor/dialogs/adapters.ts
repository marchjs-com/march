// Adapters from the dialogs to the area branches that had not landed when the dialogs were written. Each one first
// asks the editor for the real implementation (`ed.shared.<area>.<fn>` or a command the area registers) and falls
// back to a small local version so the dialog works today. When an area lands, point the adapter at it here.
//   pe-transform → resizeImage, resizeCanvas, cropCanvas, rotateCanvas, contentAwareScale, autoAlign, autoBlend
//   pe-io        → encodeFile, readPsd, parseCsv, runBatch, autosave
//   pe-styles    → (none: the dialog edits layer.styles; the compositor's renderHooks.styles draws them)
import {
  Mask, hasRaster, isContainer, renderRegion, renderRegionBytes, saveDocument, walk,
  type ImageDocument, type RGBA, type Rect,
} from "../../../../image/doc/index.ts";
import { synthesizeFill } from "../../../../image/doc/tools/heal.ts";
import type { Editor } from "../editor.ts";
import { encodeDoc, type ImageType } from "./kit.ts";

type Fn = (...a: never[]) => unknown;
const area = (ed: Editor, name: string): Record<string, Fn> | undefined => ed.shared[name] as Record<string, Fn> | undefined;

export type Resample = "auto" | "details" | "smoother" | "sharper" | "bicubic" | "bilinear" | "nearest";

// ——— pe-transform ———

/** Image › Image Size: every layer, mask, channel and the selection scaled to w × h (one undo step). */
export function resizeImage(ed: Editor, doc: ImageDocument, w: number, h: number, o: { dpi?: number; method?: Resample; scaleStyles?: boolean } = {}): void {
  const real = area(ed, "transform")?.resizeImage as ((d: ImageDocument, w: number, h: number, o: unknown) => void) | undefined;
  if (real) { real(doc, w, h, o); return; }
  // fallback until pe-transform lands: bilinear / nearest per raster, nearest for masks
  w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
  const sx = w / doc.width, sy = h / doc.height, near = o.method === "nearest";
  doc.change("Image Size", () => {
    for (const [l] of walk(doc.layers)) {
      if (hasRaster(l)) {
        const b = l.raster.bounds();
        if (b) {
          const src = l.raster.read(b.x, b.y, b.w, b.h);
          const nx = Math.floor(b.x * sx), ny = Math.floor(b.y * sy), nw = Math.max(1, Math.ceil((b.x + b.w) * sx) - nx), nh = Math.max(1, Math.ceil((b.y + b.h) * sy) - ny);
          const out = resample(src, b.w, b.h, nw, nh, near, (b.x * sx - nx), (b.y * sy - ny), sx, sy);
          l.raster.clear();
          l.raster.ox = 0; l.raster.oy = 0;
          l.raster.write(nx, ny, nw, nh, out);
        }
      }
      if (l.mask) l.mask = { ...l.mask, mask: scaleMask(l.mask.mask, w, h) };
      if (o.scaleStyles !== false && l.styles) l.styles = { ...l.styles, scale: (l.styles.scale ?? 1) * Math.sqrt(sx * sy) };
    }
    doc.channels = doc.channels.map((c) => ({ ...c, mask: scaleMask(c.mask, w, h) }));
    if (doc.selection) doc.selection = scaleMask(doc.selection, w, h);
    doc.guides = doc.guides.map((g) => ({ ...g, pos: g.pos * (g.axis === "x" ? sx : sy) }));
    doc.width = w; doc.height = h;
    if (o.dpi) doc.dpi = o.dpi;
  });
}

function resample(src: Float32Array, sw: number, sh: number, dw: number, dh: number, near: boolean, ox: number, oy: number, sx: number, sy: number): Float32Array {
  const out = new Float32Array(dw * dh * 4);
  for (let y = 0; y < dh; y++) {
    const fy = (y + 0.5 + oy) / sy - 0.5;
    for (let x = 0; x < dw; x++) {
      const fx = (x + 0.5 + ox) / sx - 0.5, o = (y * dw + x) * 4;
      if (near) {
        const ix = Math.min(sw - 1, Math.max(0, Math.round(fx))), iy = Math.min(sh - 1, Math.max(0, Math.round(fy))), i = (iy * sw + ix) * 4;
        out[o] = src[i]!; out[o + 1] = src[i + 1]!; out[o + 2] = src[i + 2]!; out[o + 3] = src[i + 3]!;
        continue;
      }
      const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
      let r = 0, g = 0, b = 0, a = 0;
      for (const [xx, yy, k] of [[x0, y0, (1 - tx) * (1 - ty)], [x0 + 1, y0, tx * (1 - ty)], [x0, y0 + 1, (1 - tx) * ty], [x0 + 1, y0 + 1, tx * ty]] as const) {
        const cx = Math.min(sw - 1, Math.max(0, xx)), cy = Math.min(sh - 1, Math.max(0, yy)), i = (cy * sw + cx) * 4, al = src[i + 3]! * k;
        r += src[i]! * al; g += src[i + 1]! * al; b += src[i + 2]! * al; a += al;
      }
      if (a > 0) { out[o] = r / a; out[o + 1] = g / a; out[o + 2] = b / a; out[o + 3] = a; }
    }
  }
  return out;
}

function scaleMask(m: Mask, w: number, h: number): Mask {
  const out = new Mask(w, h);
  out.outside = m.outside;
  for (let y = 0; y < h; y++) {
    const sy = Math.min(m.height - 1, Math.floor(((y + 0.5) * m.height) / h));
    for (let x = 0; x < w; x++) out.data[y * w + x] = m.data[sy * m.width + Math.min(m.width - 1, Math.floor(((x + 0.5) * m.width) / w))]!;
  }
  return out;
}

function shiftMask(m: Mask, w: number, h: number, dx: number, dy: number): Mask {
  const out = new Mask(w, h, m.outside);
  out.outside = m.outside;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const sx = x - dx, sy = y - dy;
    if (sx >= 0 && sy >= 0 && sx < m.width && sy < m.height) out.data[y * w + x] = m.data[sy * m.width + sx]!;
  }
  return out;
}

/** Crop / extend the canvas to `r` (document pixels; may reach outside). New background area gets `fill`. */
export function cropCanvas(ed: Editor, doc: ImageDocument, r: Rect, fill: RGBA | null = null, label = "Canvas Size"): void {
  const real = area(ed, "transform")?.cropCanvas as ((d: ImageDocument, r: Rect, fill: RGBA | null) => void) | undefined;
  if (real) { real(doc, r, fill); return; }
  // fallback until pe-transform lands: move every raster's grid, rebuild doc-size masks
  const dx = -r.x, dy = -r.y, w = Math.max(1, Math.round(r.w)), h = Math.max(1, Math.round(r.h)), ow = doc.width, oh = doc.height;
  doc.change(label, () => {
    for (const [l] of walk(doc.layers)) {
      if (hasRaster(l)) { l.raster.ox += dx; l.raster.oy += dy; }
      if (l.mask) l.mask = { ...l.mask, mask: shiftMask(l.mask.mask, w, h, dx, dy) };
      if (hasRaster(l) && doc.isBackground(l) && fill) {
        const keep: Rect = { x: dx, y: dy, w: ow, h: oh };
        for (const s of [{ x: 0, y: 0, w, h: keep.y }, { x: 0, y: keep.y + oh, w, h: h - keep.y - oh }, { x: 0, y: keep.y, w: keep.x, h: oh }, { x: keep.x + ow, y: keep.y, w: w - keep.x - ow, h: oh }])
          if (s.w > 0 && s.h > 0) l.raster.fill(s, fill);
      }
    }
    doc.channels = doc.channels.map((c) => ({ ...c, mask: shiftMask(c.mask, w, h, dx, dy) }));
    if (doc.selection) doc.selection = shiftMask(doc.selection, w, h, dx, dy);
    doc.guides = doc.guides.map((g) => ({ ...g, pos: g.pos + (g.axis === "x" ? dx : dy) }));
    doc.width = w; doc.height = h;
  });
}

/** Image › Canvas Size with an anchor (0, 0.5 or 1 on each axis). */
export function resizeCanvas(ed: Editor, doc: ImageDocument, w: number, h: number, anchor: [number, number], fill: RGBA | null): void {
  const x = Math.round((doc.width - w) * anchor[0]), y = Math.round((doc.height - h) * anchor[1]);
  cropCanvas(ed, doc, { x, y, w, h }, fill);
}

/** Image › Image Rotation › Arbitrary (pe-transform's "canvas.rotate" command). */
export function rotateCanvas(ed: Editor, angle: number): boolean {
  if (!ed.commands.has("canvas.rotate")) { ed.announce("Rotate: not available yet"); return false; }
  ed.run("canvas.rotate", angle);
  return true;
}

/** Image › Trim: the rectangle to keep. */
export function trimRect(doc: ImageDocument, basedOn: "transparent" | "topLeft" | "bottomRight", sides: { top: boolean; bottom: boolean; left: boolean; right: boolean }): Rect | null {
  const w = doc.width, h = doc.height, px = renderRegionBytes(doc, doc.bounds);
  const ref = basedOn === "topLeft" ? 0 : (w * h - 1) * 4;
  const keep = (i: number): boolean => basedOn === "transparent" ? px[i + 3]! > 0
    : Math.abs(px[i]! - px[ref]!) + Math.abs(px[i + 1]! - px[ref + 1]!) + Math.abs(px[i + 2]! - px[ref + 2]!) + Math.abs(px[i + 3]! - px[ref + 3]!) > 0;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (keep((y * w + x) * 4)) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  const r = { x: sides.left ? x0 : 0, y: sides.top ? y0 : 0, w: 0, h: 0 };
  r.w = (sides.right ? x1 + 1 : w) - r.x; r.h = (sides.bottom ? y1 + 1 : h) - r.y;
  return r;
}

/** Edit › Content-Aware Scale / Auto-Align / Auto-Blend (pe-transform commands with these options). */
export function runTransform(ed: Editor, id: "contentAwareScale" | "autoAlign" | "autoBlend", opts: Record<string, unknown>): boolean {
  const real = area(ed, "transform")?.[id] as ((ed: Editor, o: unknown) => unknown) | undefined;
  if (real) { real(ed, opts); return true; }
  const cmd = { contentAwareScale: "transform.contentAware", autoAlign: "layers.autoAlign", autoBlend: "layers.autoBlend" }[id];
  if (ed.commands.has(cmd)) { ed.run(cmd, opts); return true; }
  ed.announce(`${id}: not available yet`);
  return false;
}

// ——— pe-io ———

export type ExportFormat = "png" | "jpeg" | "webp" | "avif" | "tiff" | "svg" | "march" | "psd" | "gif";
export const MIME: Record<ExportFormat, string> = { png: "image/png", jpeg: "image/jpeg", webp: "image/webp", avif: "image/avif", tiff: "image/tiff", svg: "image/svg+xml", march: "application/x-march-image", psd: "image/vnd.adobe.photoshop", gif: "image/gif" };
export const EXT: Record<ExportFormat, string> = { png: "png", jpeg: "jpg", webp: "webp", avif: "avif", tiff: "tif", svg: "svg", march: "march-image", psd: "psd", gif: "gif" };

export interface EncodeOptions { quality?: number | undefined; scale?: number | undefined; rect?: Rect | undefined; matte?: [number, number, number] | undefined; solo?: string | null | undefined; metadata?: "none" | "copyright" | "all" | undefined; srgb?: boolean | undefined }

/** Encode the document (or a region) as a file of `format`. */
export async function encodeFile(ed: Editor, doc: ImageDocument, format: ExportFormat, o: EncodeOptions = {}): Promise<Blob | null> {
  const real = area(ed, "io")?.encode as ((d: ImageDocument, f: ExportFormat, o: EncodeOptions) => Promise<Blob | null>) | undefined;
  if (real) { const b = await real(doc, format, o); if (b) return b; }
  if (format === "march") return new Blob([await saveDocument(doc) as BlobPart], { type: MIME.march });
  if (format === "png" || format === "jpeg" || format === "webp" || format === "avif") return encodeDoc(doc, MIME[format] as ImageType, o);
  if (format === "svg") {
    // fallback until pe-io lands: an SVG wrapping the PNG composite
    const png = await encodeDoc(doc, "image/png", o);
    if (!png) return null;
    const b64 = toBase64(new Uint8Array(await png.arrayBuffer()));
    const r = o.rect ?? doc.bounds, s = o.scale ?? 1;
    return new Blob([`<svg xmlns="http://www.w3.org/2000/svg" width="${r.w * s}" height="${r.h * s}"><image width="100%" height="100%" href="data:image/png;base64,${b64}"/></svg>`], { type: MIME.svg });
  }
  return null; // tiff, psd, gif: need pe-io
}

const toBase64 = (u: Uint8Array): string => { let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return globalThis.btoa(s); };

/** Open a .psd (pe-io's reader; src/image/psd/read.ts when present). */
export async function readPsd(ed: Editor, bytes: Uint8Array, name: string): Promise<ImageDocument | null> {
  const real = area(ed, "io")?.readPsd as ((b: Uint8Array, n: string) => Promise<ImageDocument | null>) | undefined;
  if (real) return real(bytes, name);
  try {
    const path = "../../../../image/psd/read.ts";
    const m = (await import(/* @vite-ignore */ path)) as { readPsd?: (b: Uint8Array) => Promise<ImageDocument> | ImageDocument };
    return m.readPsd ? await m.readPsd(bytes) : null;
  } catch { return null; }
}

/** CSV → rows of named values (pe-io's parser; a small RFC 4180 reader until then). */
export function parseCsv(ed: Editor, text: string): Record<string, string>[] {
  const real = area(ed, "io")?.parseCsv as ((t: string) => Record<string, string>[]) | undefined;
  if (real) return real(text);
  const rows: string[][] = [];
  let cur: string[] = [], f = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (q) { if (c === "\"") { if (text[i + 1] === "\"") { f += "\""; i++; } else q = false; } else f += c; continue; }
    if (c === "\"") q = true;
    else if (c === ",") { cur.push(f); f = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; cur.push(f); f = ""; if (cur.some((x) => x !== "")) rows.push(cur); cur = []; }
    else f += c;
  }
  cur.push(f);
  if (cur.some((x) => x !== "")) rows.push(cur);
  const [head, ...body] = rows;
  return head ? body.map((r) => Object.fromEntries(head.map((k, i) => [k.trim(), r[i] ?? ""]))) : [];
}

/** File › Automate › Batch (pe-io's runner): play an action on each document. */
export async function runBatch(ed: Editor, o: { action: string; sources: ImageDocument[]; destination: "download" | "none"; naming: (doc: ImageDocument, i: number) => string; format: ExportFormat; onProgress?: (i: number, n: number) => void }): Promise<number> {
  const real = area(ed, "io")?.runBatch as ((ed: Editor, o: unknown) => Promise<number>) | undefined;
  if (real) return real(ed, o);
  const play = area(ed, "actions")?.play as ((ed: Editor, id: string, doc: ImageDocument) => unknown) | undefined;
  let done = 0;
  for (const [i, d] of o.sources.entries()) {
    o.onProgress?.(i, o.sources.length);
    if (play) await play(ed, o.action, d);
    else if (ed.commands.has(o.action)) { const e = ed.addDoc(d); ed.run(o.action); void e; }
    if (o.destination === "download") {
      const b = await encodeFile(ed, d, o.format);
      const { download } = await import("./kit.ts");
      if (b) download(b, `${o.naming(d, i)}.${EXT[o.format]}`);
    }
    done++;
  }
  o.onProgress?.(o.sources.length, o.sources.length);
  return done;
}

// ——— edit fills ———

/** Edit › Content-Aware Fill: ed.shared.fill.contentAware, else pe-brush's patch synthesis on the active layer. */
export function contentAwareFill(ed: Editor, doc: ImageDocument, o: { sampleAll?: boolean; seed?: number; newLayer?: boolean } = {}): boolean {
  const hook = (ed.shared.fill as { contentAware?: (doc: ImageDocument, o: unknown) => unknown } | undefined)?.contentAware;
  if (hook) { hook(doc, o); return true; }
  const l = doc.active, sel = doc.selection;
  if (!l || !hasRaster(l) || isContainer(l) || !sel) return false;
  const b = sel.bounds();
  if (!b) return false;
  const pad = Math.max(16, Math.round(Math.max(b.w, b.h) * 0.75));
  const r: Rect = { x: Math.max(0, b.x - pad), y: Math.max(0, b.y - pad), w: 0, h: 0 };
  r.w = Math.min(doc.width, b.x + b.w + pad) - r.x; r.h = Math.min(doc.height, b.y + b.h + pad) - r.y;
  let px: Float32Array;
  if (o.sampleAll) {
    px = renderRegion(doc, r);
    for (let i = 0; i < px.length; i += 4) { const a = px[i + 3]!; if (a > 0) { px[i]! /= a; px[i + 1]! /= a; px[i + 2]! /= a; } }
  } else px = l.raster.read(r.x, r.y, r.w, r.h);
  const mask = new Float32Array(r.w * r.h);
  for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) mask[y * r.w + x] = sel.get(r.x + x, r.y + y) / 255;
  synthesizeFill(px, r.w, r.h, mask, o.seed ?? 1);
  doc.change("Content-Aware Fill", () => {
    const target = o.newLayer ? doc.add(doc.newPixelLayer("Content-Aware Fill")) : l;
    if (o.newLayer) for (let i = 0; i < mask.length; i++) px[i * 4 + 3]! *= mask[i]!;
    target.raster.write(r.x, r.y, r.w, r.h, px);
  });
  return true;
}
