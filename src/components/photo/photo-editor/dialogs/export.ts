// File › Export As / Export for Web / Layers / Artboards to Files: format, quality, scale, matte, metadata, sRGB,
// the list of files to write (document, layers, artboards, slices), a big preview with zoom and a Before / After split,
// and the predicted file size (re-encoded after a short pause on every change).
import { signal, effect, untrack, onCleanup } from "../../../../core/reactive.ts";
import { h } from "../../../../dom/h.ts";
import { t } from "../../../../core/i18n.ts";
import { Checkbox } from "../../../forms/checkbox/index.ts";
import { TextInput } from "../../../forms/text-input/index.ts";
import { renderRegionBytes, hasRaster, type ImageDocument, type Rect, type RGBA } from "../../../../image/doc/index.ts";
import type { Editor } from "../editor.ts";
import type { DialogRequest, DialogContext } from "./index.ts";
import { dialog, row, num, pick, seg, check, color, sliderRow, section, download, paint, fmtBytes } from "./kit.ts";
import { encodeFile, EXT, type ExportFormat } from "./adapters.ts";

export interface ExportItem { id: string; kind: "document" | "layer" | "artboard" | "slice"; name: string; rect: Rect; solo?: string | undefined }

/** What can be exported one file each. */
export function exportItems(doc: ImageDocument, per: "document" | "layer" | "artboard" | "slice"): ExportItem[] {
  if (per === "layer") return doc.layers.filter((l) => l.visible).flatMap((l) => {
    const r = hasRaster(l) ? l.raster.bounds() : doc.bounds;
    return r ? [{ id: l.id, kind: "layer" as const, name: l.name, rect: clip(r, doc), solo: l.id }] : [];
  });
  if (per === "artboard") return doc.all().filter((l) => l.kind === "artboard").map((l) => ({ id: l.id, kind: "artboard" as const, name: l.name, rect: (l as { rect: Rect }).rect, solo: l.id }));
  if (per === "slice") return doc.slices.map((s) => ({ id: s.id, kind: "slice" as const, name: s.name, rect: s.rect }));
  return [{ id: "doc", kind: "document", name: doc.name, rect: doc.bounds }];
}
const clip = (r: Rect, d: ImageDocument): Rect => {
  const x = Math.max(0, r.x), y = Math.max(0, r.y);
  return { x, y, w: Math.max(1, Math.min(d.width, r.x + r.w) - x), h: Math.max(1, Math.min(d.height, r.y + r.h) - y) };
};
const safe = (s: string): string => s.replace(/[\\/:*?"<>|]+/g, "-").trim() || "image";

export default function exportDialog(ed: Editor, req: DialogRequest, ctx: DialogContext): Promise<unknown> | undefined {
  const doc = ed.doc;
  if (!doc) return undefined;
  const data = (req.data ?? {}) as { web?: boolean; per?: "layer" | "artboard" };
  const per = signal<"document" | "layer" | "artboard" | "slice">(data.per ?? "document");
  const format = signal<ExportFormat>(data.web ? "jpeg" : "png"), quality = signal(data.web ? 72 : 90);
  const scaleMode = signal<"1" | "2" | "3" | "custom">("1"), percent = signal(100);
  const useMatte = signal(false), matte = signal<RGBA>([1, 1, 1, 1]);
  const metadata = signal<"none" | "copyright" | "all">("copyright"), srgb = signal(true);
  const items = signal<(ExportItem & { on: boolean; file: string })[]>([]);
  const focus = signal(0), zoom = signal<"fit" | "1" | "2">("fit"), split = signal(true);
  const bytes = signal<number | null>(null), busy = signal(false);
  const scale = (): number => (scaleMode() === "custom" ? percent() / 100 : Number(scaleMode()));
  const lossy = (): boolean => format() === "jpeg" || format() === "webp" || format() === "avif";
  const opts = (it: ExportItem): Parameters<typeof encodeFile>[2] => ({
    quality: quality() / 100, scale: scale(), rect: it.rect, solo: it.solo, matte: useMatte() || format() === "jpeg" ? [matte()[0], matte()[1], matte()[2]] : undefined, metadata: metadata(), srgb: srgb(),
  });

  let before: HTMLCanvasElement, after: HTMLCanvasElement, timer: ReturnType<typeof setTimeout> | undefined;
  const refresh = (): void => {
    const it = items()[focus()] ?? items()[0];
    const o = it ? opts(it) : null;
    if (!it || !o) return;
    clearTimeout(timer);
    timer = setTimeout(() => void untrack(async () => {
      busy.set(true);
      const raw = renderRegionBytes(doc, it.rect, it.solo ? { solo: it.solo } : {});
      if (before) paint(before, raw, it.rect.w, it.rect.h);
      const blob = await encodeFile(doc, format(), o);
      bytes.set(blob ? blob.size : null);
      const g = globalThis as { createImageBitmap?: typeof createImageBitmap };
      if (blob && after && g.createImageBitmap && blob.type.startsWith("image/") && blob.type !== "image/svg+xml") {
        try {
          const bmp = await g.createImageBitmap(blob);
          after.width = it.rect.w; after.height = it.rect.h;
          after.getContext("2d")?.drawImage(bmp, 0, 0, it.rect.w, it.rect.h);
        } catch { /* format the platform cannot decode: keep the old frame */ }
      } else if (after) paint(after, raw, it.rect.w, it.rect.h);
      busy.set(false);
    }), 250);
  };

  // inside the dialog's owner: disposed when it closes
  const setup = (): void => {
    effect(() => { const p = per(); untrack(() => items.set(exportItems(doc, p).map((i) => ({ ...i, on: true, file: safe(i.name) })))); });
    effect(refresh);
    onCleanup(() => clearTimeout(timer));
  };
  const canvasStyle = (): Record<string, string> => {
    const it = items()[focus()];
    const z = zoom();
    return z === "fit" || !it ? { maxWidth: "100%", maxHeight: "100%" } : { width: `${it.rect.w * Number(z)}px`, height: `${it.rect.h * Number(z)}px` };
  };

  return dialog(ed, {
    title: data.web ? t`Export for Web` : t`Export As`, size: "full", class: "m-pe-export", ok: t`Export`,
    okDisabled: () => !items().some((i) => i.on),
    onOk: async () => {
      let n = 0;
      for (const it of untrack(items)) {
        if (!it.on) continue;
        const blob = await encodeFile(doc, untrack(format), untrack(() => opts(it)));
        if (!blob) { ed.announce(t`${untrack(format).toUpperCase()} is not available`); return false; }
        const name = `${it.file}${untrack(scale) !== 1 ? `@${untrack(scale)}x` : ""}.${EXT[untrack(format)]}`;
        if (ctx.export) ctx.export(blob, name); else download(blob, name);
        n++;
      }
      ed.announce(t`Exported ${n} files`);
      return n;
    },
    body: () => { setup(); return h("div", { class: "m-pe-ex" },
      h("div", { class: "m-pe-ex-side" },
        section(t`Files`,
          row(t`Export`, () => seg(per, [{ value: "document", label: t`Document` }, { value: "layer", label: t`Layers` }, { value: "artboard", label: t`Artboards` }, { value: "slice", label: t`Slices` }], t`Export`)),
          () => h("div", { class: "m-pe-ex-list", role: "list" }, items().length ? items().map((it, i) => h("div", { class: () => `m-pe-ex-item${focus() === i ? " is-on" : ""}`, role: "listitem", onFocusIn: () => focus.set(i), onClick: () => focus.set(i) },
            h(Checkbox, { "aria-label": t`Export ${it.name}`, value: it.on, onChange: (v: boolean) => { items.set(untrack(items).map((x, j) => (j === i ? { ...x, on: !!v } : x))); } }),
            h(TextInput, { size: "sm", "aria-label": t`File name for ${it.name}`, value: it.file, onChange: (v: string) => { items.set(untrack(items).map((x, j) => (j === i ? { ...x, file: v } : x))); } }),
            h("small", {}, `${it.rect.w} × ${it.rect.h}`))) : h("p", { class: "m-pe-dlg-note" }, t`Nothing to export here.`))),
        section(t`File Settings`,
          row(t`Format`, () => pick(format, [{ value: "png", label: "PNG" }, { value: "jpeg", label: "JPEG" }, { value: "webp", label: "WebP" }, { value: "avif", label: "AVIF" }, { value: "tiff", label: "TIFF" }, { value: "svg", label: "SVG" }, { value: "march-image", label: ".march-image" }, { value: "psd", label: ".psd" }])),
          () => (lossy() ? sliderRow(t`Quality`, quality, { min: 1, max: 100, suffix: "%" }) : null)),
        section(t`Image Size`,
          row(t`Scale`, () => seg(scaleMode, [{ value: "1", label: "@1x" }, { value: "2", label: "@2x" }, { value: "3", label: "@3x" }, { value: "custom", label: t`Custom` }], t`Scale`)),
          () => (scaleMode() === "custom" ? row(t`Percent`, () => num(percent, { min: 1, max: 1000, suffix: "%" })) : null),
          h("p", { class: "m-pe-dlg-note" }, () => { const it = items()[focus()]; return it ? t`${Math.round(it.rect.w * scale())} × ${Math.round(it.rect.h * scale())} px` : ""; })),
        section(t`Matte`, row(t`Matte`, () => check(useMatte, t`Fill transparency`), () => (useMatte() || format() === "jpeg" ? color(matte, t`Matte color`) : null))),
        section(t`Metadata`, row(t`Metadata`, () => pick(metadata, [{ value: "none", label: t`None` }, { value: "copyright", label: t`Copyright and contact info` }, { value: "all", label: t`All` }]))),
        section(t`Color Space`, row(t`Convert to sRGB`, () => check(srgb, t`Convert to sRGB`)))),
      h("div", { class: "m-pe-ex-view" },
        h("div", { class: "m-pe-ex-bar" },
          seg(zoom, [{ value: "fit", label: t`Fit` }, { value: "1", label: "100%" }, { value: "2", label: "200%" }], t`Zoom`),
          check(split, t`Before / After`),
          h("span", { class: "m-pe-ex-size", "aria-live": "polite" }, () => (busy() ? t`Estimating…` : bytes() == null ? t`Size unknown` : t`About ${fmtBytes(bytes()!)}`))),
        h("div", { class: () => `m-pe-ex-stage${split() ? " is-split" : ""}` },
          () => (split() ? h("figure", { class: "m-pe-ex-pane" }, h("canvas", { ref: (c: HTMLCanvasElement) => { before = c; refresh(); }, style: canvasStyle, "aria-label": t`Before` }), h("figcaption", {}, t`Before`)) : null),
          h("figure", { class: "m-pe-ex-pane" }, h("canvas", { ref: (c: HTMLCanvasElement) => { after = c; }, style: canvasStyle, role: "img", "aria-label": t`Export preview` }), h("figcaption", {}, () => (split() ? t`After` : t`Preview`)))))); },
  });
}
