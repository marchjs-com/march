// The dialogs' bridge to the document engine: image / canvas size, rotation, trim, content-aware scale, auto-align and
// auto-blend (src/image/doc/transform), export encoders (src/image/doc/export), PSD (src/image/psd), variables and data
// sets (src/image/doc/variables.ts), actions and batch (src/image/doc/actions.ts). Only option mapping lives here: every
// pixel operation is the engine's.
import {
  imageSize, canvasSize, rotateCanvas as rotateDoc, trim, trimBounds, contentAwareScaleLayer, autoAlign as alignLayers, autoBlend as blendLayers,
  type ResampleMethod, type Anchor9, type AlignProjection, type AutoBlendOptions,
} from "../../../../image/doc/transform/index.ts";
import { exportImage, canEncode, MIME_TYPES, EXTENSIONS, type ExportFormat as DocFormat, type ExportOptions, type ExportMetadata } from "../../../../image/doc/export/index.ts";
import { readPsd as psdRead, writePsd, isPsd } from "../../../../image/psd/index.ts";
import { play as playAction, batch as batchFiles, builtinActions, type Action, type ActionSet } from "../../../../image/doc/actions.ts";
import { ImageDocument, hasRaster, isContainer, isMarchImage, loadDocument, renderRegion, type RGBA, type Rect } from "../../../../image/doc/index.ts";
import { synthesizeFill } from "../../../../image/doc/tools/heal.ts";
import { decodeImage, type Editor } from "../editor.ts";

// ——— transform ———

/** The resample choices of Image Size (dialog names) → the engine's methods. */
export type Resample = "auto" | "details" | "smoother" | "sharper" | "bicubic" | "bilinear" | "nearest";
export const RESAMPLE: Record<Resample, ResampleMethod | "auto"> = {
  auto: "auto", details: "preserve-details", smoother: "bicubic-smoother", sharper: "bicubic-sharper", bicubic: "bicubic", bilinear: "bilinear", nearest: "nearest",
};

/** Image › Image Size (one step; false when nothing changed). `resample` false changes only the resolution. */
export function resizeImage(doc: ImageDocument, w: number, h: number, o: { dpi?: number | undefined; method?: Resample | undefined; scaleStyles?: boolean | undefined; resample?: boolean | undefined } = {}): boolean {
  return imageSize(doc, { width: w, height: h, dpi: o.dpi, method: RESAMPLE[o.method ?? "auto"], scaleStyles: o.scaleStyles, constrain: false, resample: o.resample });
}

/** Image › Canvas Size: anchor as [x, y] in 0 / 0.5 / 1; new area of the background gets `fill`. */
export function resizeCanvas(doc: ImageDocument, w: number, h: number, anchor: [number, number], fill: RGBA | null): boolean {
  const a = (Math.round(anchor[1] * 2) * 3 + Math.round(anchor[0] * 2)) as Anchor9;
  return canvasSize(doc, { width: w, height: h, anchor: a, color: fill });
}

/** Image › Image Rotation (any angle; clockwise positive); the uncovered corners get the background color. */
export function rotateCanvas(ed: Editor, doc: ImageDocument, angle: number): boolean {
  return rotateDoc(doc, angle, { method: "bicubic", color: ed.bg.peek() });
}

export type TrimBase = "transparent" | "top-left" | "bottom-right";
export interface TrimSides { top: boolean; bottom: boolean; left: boolean; right: boolean }
/** The rectangle Image › Trim would keep. */
export const trimRect = (doc: ImageDocument, based: TrimBase, s: TrimSides): Rect | null => trimBounds(doc, { based, ...s });
/** Image › Trim (one step; false when nothing to trim). */
export const trimDoc = (doc: ImageDocument, based: TrimBase, s: TrimSides): boolean => trim(doc, { based, ...s });

/** Edit › Content-Aware Scale of the active pixel layer into `to` (one step). */
export function contentAwareScale(doc: ImageDocument, to: Rect, o: { amount?: number; skin?: boolean; protectChannel?: string | undefined } = {}): boolean {
  const l = doc.active;
  return !!l && contentAwareScaleLayer(doc, l, to, { amount: o.amount, skin: o.skin, protectChannel: o.protectChannel });
}
/** Edit › Auto-Align Layers: the layers that found a match. */
export function autoAlign(doc: ImageDocument, ids: string[], projection: AlignProjection, reference?: string): number {
  const r = alignLayers(doc, ids, projection, reference ? { reference } : {});
  return [...r.values()].filter(Boolean).length;
}
/** Edit › Auto-Blend Layers: the masks made. */
export const autoBlend = (doc: ImageDocument, ids: string[], o: AutoBlendOptions): number => blendLayers(doc, ids, o).length;
export type { AlignProjection };

// ——— export ———

export type ExportFormat = DocFormat | "psd";
export const MIME: Record<ExportFormat, string> = { ...MIME_TYPES, psd: "image/vnd.adobe.photoshop" };
export const EXT: Record<ExportFormat, string> = { ...EXTENSIONS, psd: "psd" };

export interface EncodeOptions {
  quality?: number | undefined; scale?: number | undefined; rect?: Rect | undefined; matte?: [number, number, number] | undefined;
  /** Export one layer or artboard alone. */
  solo?: string | null | undefined;
  metadata?: "none" | "copyright" | "all" | undefined; srgb?: boolean | undefined;
}

/** The File Info fields kept in doc.meta.info (File › File Info). */
export interface FileInfo { title?: string; author?: string; copyright?: string; description?: string; keywords?: string; status?: "unknown" | "copyrighted" | "public" }
export const fileInfo = (doc: ImageDocument): FileInfo => ((doc.meta["info"] ?? {}) as FileInfo);

function metadataOf(doc: ImageDocument, how: EncodeOptions["metadata"]): ExportMetadata {
  const i = fileInfo(doc), m: ExportMetadata = { software: "March" };
  if (how === "none") return m;
  if (i.copyright) m.copyright = i.copyright;
  if (i.author) m.author = i.author;
  if (how === "all") { if (i.title) m.title = i.title; if (i.description) m.description = i.description; }
  return m;
}

/** Can this runtime write the format? */
export const canWrite = (f: ExportFormat): Promise<boolean> => (f === "psd" ? Promise.resolve(true) : canEncode(f));

/** Encode the document (or a region / one layer) as a file of `format`; null when the runtime cannot. */
export async function encodeFile(doc: ImageDocument, format: ExportFormat, o: EncodeOptions = {}): Promise<Blob | null> {
  try {
    if (format === "psd") return new Blob([await writePsd(doc) as BlobPart], { type: MIME.psd });
    const opts: ExportOptions = { format, quality: o.quality, scale: o.scale, matte: o.matte, metadata: metadataOf(doc, o.metadata), colorProfile: o.srgb === false ? null : "srgb" };
    const solo = o.solo ? doc.find(o.solo) : null;
    if (solo?.kind === "artboard") opts.artboardId = solo.id;
    else if (solo) opts.layerId = solo.id;
    if (o.rect) opts.region = o.rect;
    const r = await exportImage(doc, opts);
    return new Blob([r.bytes as BlobPart], { type: r.mime });
  } catch { return null; }
}

// ——— files ———

/** Bytes of a file as a document without adding a tab (.march-image, .psd, or an image the platform decodes). */
export async function readDocument(bytes: Uint8Array, name: string): Promise<ImageDocument | null> {
  try {
    if (isMarchImage(bytes)) return await loadDocument(bytes);
    if (isPsd(bytes)) { const d = await psdRead(bytes); d.name = name.replace(/\.[^.]+$/, ""); return d; }
    const img = await decodeImage(bytes);
    if (!img) return null;
    const d = new ImageDocument({ width: img.width, height: img.height, name: name.replace(/\.[^.]+$/, ""), background: "transparent" });
    const l = d.newPixelLayer("Background");
    l.raster.write(0, 0, img.width, img.height, img.data);
    l.data = { background: true };
    l.locks.position = true;
    d.layers.push(l);
    d.activeId = l.id; d.selected = [l.id];
    d.history.clear();
    return d;
  } catch { return null; }
}

/** Open a .psd (src/image/psd). */
export async function readPsd(bytes: Uint8Array, name: string): Promise<ImageDocument | null> {
  try { const d = await psdRead(bytes); d.name = name.replace(/\.[^.]+$/, ""); return d; } catch { return null; }
}

// ——— actions ———

/** The action sets the editor has (the Actions panel's `ed.shared.actionSets`, else the built-in set). */
export function actionSets(ed: Editor): ActionSet[] {
  const own = ed.shared.actionSets as ActionSet[] | undefined;
  return own?.length ? own : [builtinActions()];
}
export const findAction = (ed: Editor, id: string): Action | undefined => actionSets(ed).flatMap((s) => s.actions).find((a) => a.id === id);

export interface BatchJob {
  action: Action;
  /** Open documents (changed in place, each step undoable) or files. */
  source: { kind: "open"; docs: ImageDocument[] } | { kind: "files"; files: File[] };
  /** Files: where results go. */
  destination: "none" | "download";
  format: ExportFormat;
  naming: (name: string, i: number) => string;
  continueOnError: boolean;
  write: (blob: Blob, name: string) => void;
  onProgress?: ((done: number, total: number) => void) | undefined;
}

/** File › Automate › Batch: play an action over documents or files. */
export async function runBatch(ed: Editor, job: BatchJob): Promise<{ done: number; errors: number }> {
  const ctx = { shared: ed.shared, fg: ed.fg.peek(), bg: ed.bg.peek() };
  if (job.source.kind === "open") {
    let done = 0, errors = 0;
    const docs = job.source.docs;
    for (const [i, d] of docs.entries()) {
      try { const r = await playAction(d, job.action, { ctx }); if (r.completed) done++; else errors++; } catch { errors++; if (!job.continueOnError) break; }
      job.onProgress?.(i + 1, docs.length);
    }
    return { done, errors };
  }
  const files = job.source.files;
  const r = await batchFiles(files, job.action, {
    open: async (f) => { const d = await readDocument(new Uint8Array(await f.arrayBuffer()), f.name); if (!d) throw new Error(`Could not open ${f.name}`); return d; },
    save: async (d, f, i) => {
      if (job.destination === "none") { ed.addDoc(d, f.name); return; }
      const b = await encodeFile(d, job.format);
      if (!b) throw new Error(`${job.format} is not available`);
      job.write(b, `${job.naming(f.name.replace(/\.[^.]+$/, ""), i + 1)}.${EXT[job.format]}`);
    },
    continueOnError: job.continueOnError,
    play: { ctx },
    onProgress: (n, total) => job.onProgress?.(n, total),
  });
  return { done: r.done, errors: r.errors.length };
}

// ——— edit fills ———

/** Edit › Content-Aware Fill: `ed.shared.fill.contentAware` when a plug-in gives one, else the heal tool's patch synthesis. */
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
