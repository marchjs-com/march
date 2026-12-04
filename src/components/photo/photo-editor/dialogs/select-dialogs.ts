// Select menu dialogs: Modify (Expand, Contract, Border, Smooth, Feather), Color Range, Select and Mask, Load Selection
// and Find Layers. Previews run as a transaction on the real selection (the canvas draws its ants); OK keeps one step.
import { signal, effect, untrack } from "../../../../core/reactive.ts";
import { h } from "../../../../dom/h.ts";
import { t } from "../../../../core/i18n.ts";
import { ListRow } from "../../../data/list-row/index.ts";
import { roving } from "../../../../ui/focus.ts";
import {
  select, selectAndMask, findLayers, selectFoundLayers, modifyBorder, modifySmooth, modifyExpand, modifyContract, modifyFeather,
  type ImageDocument, type LayerKind, type RGBA, type Mask,
} from "../../../../image/doc/index.ts";
import type { Editor } from "../editor.ts";
import type { DialogRequest, DialogContext } from "./index.ts";
import { dialog, preview, livePreview, previewToggle, row, numRow, sliderRow, pickRow, colorRow, check, seg, section, textRow, paint, nothing, type Opt } from "./kit.ts";

type Modify = "expand" | "contract" | "border" | "smooth" | "feather";
const MODIFY: Record<Modify, { fn: (doc: ImageDocument, n: number) => void; title: () => string; label: () => string; def: number; max: number }> = {
  expand: { fn: modifyExpand, title: () => t`Expand Selection`, label: () => t`Expand By`, def: 4, max: 500 },
  contract: { fn: modifyContract, title: () => t`Contract Selection`, label: () => t`Contract By`, def: 4, max: 500 },
  border: { fn: modifyBorder, title: () => t`Border Selection`, label: () => t`Width`, def: 8, max: 200 },
  smooth: { fn: modifySmooth, title: () => t`Smooth Selection`, label: () => t`Sample Radius`, def: 4, max: 500 },
  feather: { fn: modifyFeather, title: () => t`Feather Selection`, label: () => t`Feather Radius`, def: 5, max: 1000 },
};
const opts = <T extends string>(o: [T, string][]): Opt<T>[] => o.map(([value, label]) => ({ value, label }));
const OPS = (): Opt<select.SelectOp>[] => opts([["new", t`New Selection`], ["add", t`Add to Selection`], ["subtract", t`Subtract from Selection`], ["intersect", t`Intersect with Selection`]]);

/** Draw a doc-size mask into a small canvas (white = selected). */
function paintMask(c: HTMLCanvasElement, m: Mask | null, max = 200): void {
  const k = Math.min(1, max / Math.max(m?.width ?? 1, m?.height ?? 1));
  const w = Math.max(1, Math.round((m?.width ?? 1) * k)), hh = Math.max(1, Math.round((m?.height ?? 1) * k)), out = new Uint8ClampedArray(w * hh * 4);
  for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) {
    const v = m ? m.get(Math.floor(x / k), Math.floor(y / k)) : 0, i = (y * w + x) * 4;
    out[i] = out[i + 1] = out[i + 2] = v; out[i + 3] = 255;
  }
  paint(c, out, w, hh);
}

export default function selectDialogs(ed: Editor, req: DialogRequest, _ctx: DialogContext): Promise<unknown> | undefined {
  const doc = ed.doc;
  if (!doc) { nothing(ed, req.what); return undefined; }
  switch (req.what) {
    case "modify": return modifyDialog(ed, doc, (req.data as Modify | undefined) ?? "feather");
    case "colorRange": return colorRangeDialog(ed, doc);
    case "selectAndMask": return refineDialog(ed, doc);
    case "loadSelection": return loadDialog(ed, doc);
    case "findLayers": return findDialog(ed, doc);
  }
  return undefined;
}

function modifyDialog(ed: Editor, doc: ImageDocument, how: Modify): Promise<unknown> | undefined {
  if (!doc.selection) { ed.announce(t`No selection`); return undefined; }
  const m = MODIFY[how] ?? MODIFY.feather;
  const n = signal(m.def), on = signal(true);
  const live = livePreview(preview(doc, m.title(), () => m.fn(doc, untrack(n))), () => on(), () => n());
  return dialog(ed, {
    title: m.title(), size: "sm", live, extra: () => previewToggle(on),
    onOk: () => { live.onOk(); ed.announce(t`${m.title()}: ${untrack(n)} px`); return true; },
    body: () => [numRow(m.label(), n, { min: how === "smooth" || how === "feather" ? 0 : 1, max: m.max, step: how === "feather" ? 0.5 : 1, decimals: how === "feather" ? 1 : 0, suffix: "px" })],
  });
}

type RangeSource = "sampled" | "reds" | "yellows" | "greens" | "cyans" | "blues" | "magentas" | "highlights" | "midtones" | "shadows" | "skin";
function colorRangeDialog(ed: Editor, doc: ImageDocument): Promise<unknown> {
  const src = signal<RangeSource>("sampled"), color = signal<RGBA>(untrack(ed.fg)), fuzz = signal(40), invert = signal(false), op = signal<select.SelectOp>("new"), on = signal(true);
  let canvas: HTMLCanvasElement | undefined;
  const live = livePreview(preview(doc, "Color Range", () => {
    const s = untrack(src);
    const m = select.colorRange(doc, { fuzziness: untrack(fuzz), invert: untrack(invert), ...(s === "sampled" ? { color: untrack(color) } : { preset: s }) });
    select.combine(doc, m, untrack(op));
  }), () => on(), () => [src(), color(), fuzz(), invert(), op()]);
  return dialog(ed, {
    title: t`Color Range`, size: "md", class: "m-pe-crange", live, extra: () => previewToggle(on),
    onOk: () => { live.onOk(); ed.announce(doc.selection ? t`Color range selected` : t`No pixels matched`); return true; },
    body: () => {
      effect(() => { src(); color(); fuzz(); invert(); op(); on(); if (canvas) untrack(() => paintMask(canvas!, doc.selection)); });
      return h("div", { class: "m-pe-crange-body" },
        h("div", { class: "m-pe-crange-fields" },
          pickRow(t`Select`, src, opts<RangeSource>([["sampled", t`Sampled Colors`], ["reds", t`Reds`], ["yellows", t`Yellows`], ["greens", t`Greens`], ["cyans", t`Cyans`], ["blues", t`Blues`], ["magentas", t`Magentas`], ["highlights", t`Highlights`], ["midtones", t`Midtones`], ["shadows", t`Shadows`], ["skin", t`Skin Tones`]])),
          () => (src() === "sampled" ? [colorRow(t`Color`, color), sliderRow(t`Fuzziness`, fuzz, { min: 0, max: 200 })] : null),
          row(t`Invert`, () => check(invert, t`Invert`)),
          pickRow(t`Selection`, op, OPS())),
        h("canvas", { class: "m-pe-crange-preview", ref: (c: HTMLCanvasElement) => { canvas = c; paintMask(c, doc.selection); }, role: "img", "aria-label": t`Selection preview` }));
    },
  });
}

type Output = "selection" | "mask" | "layer" | "layer-mask";
function refineDialog(ed: Editor, doc: ImageDocument): Promise<unknown> | undefined {
  if (!doc.selection) { ed.announce(t`Select and Mask needs a selection`); return undefined; }
  const radius = signal(0), smart = signal(false), smooth = signal(0), feather = signal(0), contrast = signal(0), shift = signal(0);
  const decon = signal(false), amount = signal(100), output = signal<Output>("selection"), on = signal(true);
  const refine = () => ({ radius: radius(), smartRadius: smart(), smooth: smooth(), feather: feather(), contrast: contrast(), shiftEdge: shift(), decontaminate: decon() ? amount() / 100 : 0 });
  // the preview shows the refined selection; OK sends it to the chosen output
  const p = preview(doc, "Select and Mask", () => { selectAndMask(doc, { ...untrack(refine), output: "selection" }); });
  const live = livePreview(p, () => on(), refine);
  return dialog(ed, {
    title: t`Select and Mask`, size: "md", class: "m-pe-refine", live, extra: () => previewToggle(on),
    onOk: () => {
      p.stop();
      selectAndMask(doc, { ...untrack(refine), output: untrack(output) });
      ed.announce(t`Selection refined`);
      return true;
    },
    body: () => [
      section(t`Edge Detection`, sliderRow(t`Radius`, radius, { min: 0, max: 250, suffix: "px" }), row(t`Smart Radius`, () => check(smart, t`Smart Radius`))),
      section(t`Global Refinements`,
        sliderRow(t`Smooth`, smooth, { min: 0, max: 100 }), sliderRow(t`Feather`, feather, { min: 0, max: 250, suffix: "px" }),
        sliderRow(t`Contrast`, contrast, { min: 0, max: 100, suffix: "%" }), sliderRow(t`Shift Edge`, shift, { min: -100, max: 100, suffix: "%" })),
      section(t`Output Settings`,
        row(t`Decontaminate Colors`, () => check(decon, t`Decontaminate Colors`)),
        () => (decon() ? sliderRow(t`Amount`, amount, { min: 0, max: 100, suffix: "%" }) : null),
        pickRow(t`Output To`, output, opts<Output>([["selection", t`Selection`], ["mask", t`Layer Mask`], ["layer", t`New Layer`], ["layer-mask", t`New Layer with Layer Mask`]]))),
    ],
  });
}

function loadDialog(ed: Editor, doc: ImageDocument): Promise<unknown> | undefined {
  const sources = (): Opt<string>[] => [
    ...doc.channels.map((c) => ({ value: `c:${c.id}`, label: c.name })),
    ...(doc.active ? [{ value: `l:${doc.active.id}`, label: t`${doc.active.name} Transparency` }] : []),
  ];
  if (!sources().length) { ed.announce(t`No channels to load`); return undefined; }
  const src = signal(sources()[0]!.value), inv = signal(false), op = signal<select.SelectOp>(doc.selection ? "new" : "new");
  return dialog(ed, {
    title: t`Load Selection`, size: "sm",
    onOk: () => {
      const s = untrack(src), id = s.slice(2);
      doc.change("Load Selection", () => {
        if (s.startsWith("c:")) select.loadFromChannel(doc, id, untrack(op), untrack(inv));
        else {
          const m = select.layerAlphaMask(doc, id);
          if (untrack(inv)) { const d = m.writable(); for (let i = 0; i < d.length; i++) d[i] = 255 - d[i]!; }
          select.combine(doc, m, untrack(op));
        }
      });
      ed.announce(t`Selection loaded`);
      return true;
    },
    body: () => [
      section(t`Source`, pickRow(t`Channel`, src, sources), row(t`Invert`, () => check(inv, t`Invert`))),
      section(t`Operation`, seg(op, OPS(), t`Operation`)),
    ],
  });
}

const KINDS = (): Opt<LayerKind | "">[] => opts<LayerKind | "">([["", t`All Kinds`], ["pixel", t`Pixel`], ["adjustment", t`Adjustment`], ["text", t`Type`], ["shape", t`Shape`], ["smart", t`Smart Object`], ["fill", t`Fill`], ["group", t`Group`], ["artboard", t`Artboard`]]);
function findDialog(ed: Editor, doc: ImageDocument): Promise<unknown> {
  const name = signal(""), kind = signal<LayerKind | "">("");
  const q = (): { name?: string; kind?: LayerKind } => ({ ...(name().trim() ? { name: name().trim() } : {}), ...(kind() ? { kind: kind() as LayerKind } : {}) });
  const found = () => findLayers(doc, q());
  return dialog(ed, {
    title: t`Find Layers`, size: "sm", ok: t`Select`, okDisabled: () => !found().length,
    onOk: () => { const f = selectFoundLayers(doc, untrack(q)); ed.announce(t`${f.length} layers selected`); return true; },
    body: () => [
      textRow(t`Name`, name, t`Part of a layer name`),
      pickRow(t`Kind`, kind, KINDS()),
      h("p", { class: "m-pe-dlg-note", "aria-live": "polite" }, () => t`${found().length} found`),
      h("div", {
        class: "m-pe-find-list", role: "listbox", "aria-label": t`Matching layers`, "data-no-enter": "",
        onKeyDown: (e: KeyboardEvent) => { roving(e, [...(e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>("[role=option]")]); },
      }, () => found().slice(0, 200).map((l, i) => h(ListRow, { size: "sm", role: "option", tabindex: i ? "-1" : "0", "aria-selected": "true", title: l.name, sub: l.kind }))),
    ],
  });
}
