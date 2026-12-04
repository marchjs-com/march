// File commands that need UI: Open (file picker: images, .march-image, .psd), Save / Save As (format choice), Close
// with "save changes?", Place Embedded, Quick Export as PNG, Print (a PNG page in a new window) and Duplicate.
import { signal, untrack } from "../../../../core/reactive.ts";
import { h } from "../../../../dom/h.ts";
import { t } from "../../../../core/i18n.ts";
import { FileUpload } from "../../../forms/file-upload/index.ts";
import { ImageDocument, loadDocument, saveDocument } from "../../../../image/doc/index.ts";
import { placeEmbedded } from "../../../../image/doc/smart/smart.ts";
import { decodeImage, type Editor, type DocEntry } from "../editor.ts";
import type { DialogRequest, DialogContext } from "./index.ts";
import { dialog, choose, download, encodeDoc, pickRow, textRow, check, row } from "./kit.ts";
import { encodeFile, readPsd, EXT, MIME, type ExportFormat } from "./adapters.ts";

const ACCEPT = "image/*,.march-image,.psd";
const asFiles = (v: unknown): File[] => (Array.isArray(v) ? v : v ? [v] : []).filter((x): x is File => typeof Blob !== "undefined" && x instanceof Blob);

/** Pick files with a hidden file input (the platform's chooser). */
export function pickFiles(accept = ACCEPT, multiple = true): Promise<File[]> {
  const d = globalThis.document;
  return new Promise((resolve) => {
    const input = h("input", { type: "file", accept, multiple, hidden: true, onChange: () => { resolve([...(input.files ?? [])]); input.remove(); } }) as HTMLInputElement;
    d.body.append(input);
    input.addEventListener("cancel", () => { resolve([]); input.remove(); });
    input.click();
  });
}

/** Open files into the editor (.psd through pe-io's reader). */
export async function openFiles(ed: Editor, files: readonly File[]): Promise<number> {
  let n = 0;
  for (const f of files) {
    const bytes = new Uint8Array(await f.arrayBuffer());
    if (/\.psd$/i.test(f.name)) {
      const doc = await readPsd(ed, bytes, f.name);
      if (doc) { ed.addDoc(doc, f.name); n++; } else ed.announce(t`Could not open ${f.name}`);
      continue;
    }
    const e = await ed.open(bytes, f.name);
    if (e) n++; else ed.announce(t`Could not open ${f.name}`);
  }
  return n;
}

async function saveEntry(ed: Editor, ctx: DialogContext, e: DocEntry, format: ExportFormat = "march", name?: string): Promise<boolean> {
  if (format === "march") {
    const bytes = await ed.save(e.id);
    if (!bytes) return false;
    const file = name ?? `${(e.file ?? e.doc.name).replace(/\.[^.]+$/, "")}.march-image`;
    if (ctx.save) ctx.save(bytes, e.doc);
    else download(new Blob([bytes as BlobPart], { type: MIME.march }), file);
    e.file = file;
    ed.announce(t`Saved ${file}`);
    return true;
  }
  const blob = await encodeFile(ed, e.doc, format);
  if (!blob) { ed.announce(t`${format.toUpperCase()} is not available`); return false; }
  const file = name ?? `${e.doc.name}.${EXT[format]}`;
  if (ctx.export) ctx.export(blob, file); else download(blob, file);
  ed.announce(t`Saved ${file}`);
  return true;
}

export default async function files(ed: Editor, req: DialogRequest, ctx: DialogContext): Promise<unknown> {
  const e = ed.entry();
  switch (req.what) {
    case "open": {
      const chosen = signal<File[]>([]);
      return dialog(ed, {
        title: t`Open`, size: "sm", ok: t`Open`, okDisabled: () => !chosen().length,
        body: () => [
          h(FileUpload, { accept: ACCEPT, multiple: true, label: t`Drop images, .march-image or .psd files here`, preview: false, onChange: (f: unknown) => chosen.set(asFiles(f)) }),
        ],
        onOk: async () => (await openFiles(ed, untrack(chosen))) > 0,
      });
    }
    case "save": {
      if (!e) return undefined;
      if (e.file && !/\.march-image$/i.test(e.file) && !e.file.includes(".")) return saveEntry(ed, ctx, e);
      return saveEntry(ed, ctx, e, "march", e.file && /\.march-image$/i.test(e.file) ? e.file : undefined);
    }
    case "saveAs": {
      if (!e) return undefined;
      const name = signal(e.doc.name), format = signal<ExportFormat>("march");
      return dialog(ed, {
        title: t`Save As`, size: "sm", ok: t`Save`,
        body: () => [
          textRow(t`File name`, name),
          pickRow(t`Format`, format, [
            { value: "march", label: t`March image (.march-image)` }, { value: "psd", label: t`Layered (.psd)` },
            { value: "png", label: "PNG" }, { value: "jpeg", label: "JPEG" }, { value: "webp", label: "WebP" }, { value: "tiff", label: "TIFF" },
          ]),
          h("p", { class: "m-pe-dlg-note" }, () => (format() === "march" || format() === "psd" ? t`Keeps layers, masks and history snapshots.` : t`Flattens the image.`)),
        ],
        onOk: async () => { const n = untrack(name).trim() || e.doc.name; const f = untrack(format); if (f === "march") e.doc.name = n; return saveEntry(ed, ctx, e, f, `${n}.${EXT[f]}`); },
      });
    }
    case "close": {
      const id = typeof req.data === "string" ? req.data : e?.id;
      const entry = id ? ed.entry(id) : null;
      if (!entry) return undefined;
      if (!entry.doc.dirtySinceSave) { ed.close(entry.id); return true; }
      const a = await choose(ed, t`Save changes?`, t`Save changes to “${entry.doc.name}” before closing?`, [
        { value: "discard", label: t`Don't Save` }, { value: "cancel", label: t`Cancel` }, { value: "save", label: t`Save`, variant: "primary" },
      ]);
      if (a === "save") { if (await saveEntry(ed, ctx, entry)) ed.close(entry.id); return a; }
      if (a === "discard") { ed.close(entry.id); return a; }
      return undefined;
    }
    case "place": {
      const d = ed.doc;
      if (!d) return undefined;
      const asSmart = signal(true), chosen = signal<File[]>([]);
      return dialog(ed, {
        title: t`Place Embedded`, size: "sm", ok: t`Place`, okDisabled: () => !chosen().length,
        body: () => [
          h(FileUpload, { accept: "image/*,.march-image", multiple: false, label: t`Choose an image to place`, preview: false, onChange: (f: unknown) => chosen.set(asFiles(f)) }),
          row(t`Smart object`, () => check(asSmart, t`Place as a smart object`)),
        ],
        onOk: async () => {
          const f = untrack(chosen)[0];
          if (!f) return false;
          return placeFile(ed, d, f, untrack(asSmart));
        },
      });
    }
    case "quickExport": {
      if (!e) return undefined;
      const blob = await encodeDoc(e.doc, "image/png");
      if (!blob) { ed.announce(t`PNG export needs a browser`); return undefined; }
      const name = `${e.doc.name}.png`;
      if (ctx.export) ctx.export(blob, name); else download(blob, name);
      ed.announce(t`Exported ${name}`);
      return blob;
    }
    case "print": {
      if (!e) return undefined;
      // CSP-safe: the composite as a PNG Blob URL in a new window; the user prints it from there
      const blob = await encodeDoc(e.doc, "image/png", { matte: [1, 1, 1] });
      if (!blob) return undefined;
      const url = URL.createObjectURL(blob);
      const w = globalThis.open?.(url, "_blank");
      if (w) { w.addEventListener?.("load", () => w.print()); setTimeout(() => URL.revokeObjectURL(url), 120_000); }
      else download(blob, `${e.doc.name}.png`);
      return true;
    }
    case "duplicateDoc": {
      const src = (req.data as ImageDocument | undefined) ?? e?.doc;
      if (!src) return undefined;
      const name = signal(t`${src.name} copy`), merged = signal(false);
      return dialog(ed, {
        title: t`Duplicate Image`, size: "sm",
        body: () => [textRow(t`As`, name), row(t`Merged layers only`, () => check(merged, t`Merged layers only`))],
        onOk: async () => {
          const copy = await loadDocument(await saveDocument(src));
          copy.name = untrack(name);
          if (untrack(merged)) {
            const { renderRegion } = await import("../../../../image/doc/index.ts");
            const px = renderRegion(copy, copy.bounds);
            for (let i = 0; i < px.length; i += 4) { const a = px[i + 3]!; if (a > 0) { px[i]! /= a; px[i + 1]! /= a; px[i + 2]! /= a; } }
            const l = copy.newPixelLayer("Background");
            l.raster.write(0, 0, copy.width, copy.height, px);
            l.data = { background: true }; l.locks.position = true;
            copy.layers = [l]; copy.activeId = l.id; copy.selected = [l.id];
          }
          copy.history.clear();
          ed.addDoc(copy);
          return true;
        },
      });
    }
  }
  return undefined;
}

/** Place a file in the document: a smart object (pe-vector's smart layers) or a pixel layer, centered. */
export async function placeFile(ed: Editor, d: ImageDocument, f: File | Blob, smart: boolean): Promise<boolean> {
  const bytes = new Uint8Array(await f.arrayBuffer());
  const img = await decodeImage(bytes);
  if (!img) { ed.announce(t`Could not read the image`); return false; }
  const k = Math.min(1, d.width / img.width, d.height / img.height), w = img.width * k, hh = img.height * k;
  const x = (d.width - w) / 2, y = (d.height - hh) / 2, name = (f as File).name?.replace(/\.[^.]+$/, "") ?? t`Placed`;
  if (smart) {
    const child = new ImageDocument({ width: img.width, height: img.height, name, background: "transparent", depth: d.depth });
    const l = child.newPixelLayer(name);
    l.raster.write(0, 0, img.width, img.height, img.data);
    child.layers.push(l);
    placeEmbedded(d, child, [k, 0, x, 0, k, y, 0, 0, 1], name);
  } else d.change("Place Embedded", () => {
    const l = d.add(d.newPixelLayer(name));
    if (k === 1) { l.raster.write(Math.round(x), Math.round(y), img.width, img.height, img.data); return; }
    const W = Math.max(1, Math.round(w)), H = Math.max(1, Math.round(hh)), out = new Float32Array(W * H * 4);
    for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) { const s = (Math.min(img.height - 1, Math.floor(yy / k)) * img.width + Math.min(img.width - 1, Math.floor(xx / k))) * 4; out.set(img.data.subarray(s, s + 4), (yy * W + xx) * 4); }
    l.raster.write(Math.round(x), Math.round(y), W, H, out);
  });
  ed.announce(t`Placed ${name}`);
  return true;
}
