// Edit menu dialogs: Fill, Stroke, Fade, Content-Aware Fill, Generative Fill (a plug-in's; content-aware fill offered
// without one), Define Pattern, Define Brush Preset, New Fill Layer › Pattern, Content-Aware Scale, Auto-Align and
// Auto-Blend Layers. Pixel work is the engine's: paints from paint.ts, blending from blend.ts, the rest from transform.
import { signal, effect, untrack } from "../../../../core/reactive.ts";
import { h } from "../../../../dom/h.ts";
import { t } from "../../../../core/i18n.ts";
import { Button } from "../../../actions/button/index.ts";
import { Textarea } from "../../../forms/textarea/index.ts";
import {
  select, hasRaster, newId, renderRegion, renderPaint, compositeInto, premultiply, unpremultiply, tipFromRGBA,
  type ImageDocument, type Layer, type Mask, type Paint, type Pattern, type RGBA, type Rect, type BlendMode, type BrushPreset,
} from "../../../../image/doc/index.ts";
import type { Editor } from "../editor.ts";
import type { DialogRequest, DialogContext } from "./index.ts";
import { openDialog } from "./index.ts";
import {
  dialog, preview, livePreview, previewToggle, pct, row, numRow, sliderRow, pickRow, colorRow, textRow, check, seg, section, blendOptions, paint, toBytes, nothing, type Opt,
} from "./kit.ts";
import { contentAwareFill, contentAwareScale, autoAlign, autoBlend, type AlignProjection } from "./adapters.ts";
import { patterns } from "./layer-style.ts";

type PixelLayer = Layer & { kind: "pixel" };
const pixelLayer = (doc: ImageDocument): PixelLayer | null => { const l = doc.active; return l && l.kind === "pixel" && hasRaster(l) && !l.locks.pixels ? l as PixelLayer : null; };

/** Selection coverage (0–1) over `r`, or null for "everything". */
function coverage(sel: Mask | null, r: Rect): Float32Array | null {
  if (!sel) return null;
  const out = new Float32Array(r.w * r.h);
  for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) out[y * r.w + x] = sel.get(r.x + x, r.y + y) / 255;
  return out;
}

/**
 * Composite a paint (solid, gradient, pattern) into a pixel layer over `r` through a coverage plane, with a blend mode
 * and opacity (blend.ts compositeInto); `keepAlpha` locks the layer's transparency.
 */
export function paintArea(doc: ImageDocument, l: PixelLayer, r: Rect, cov: Float32Array | null, p: Paint, mode: BlendMode, opacity: number, keepAlpha: boolean): void {
  const dst = premultiply(l.raster.read(r.x, r.y, r.w, r.h));
  const alpha = keepAlpha ? dst.filter((_v, i) => (i & 3) === 3) : null;
  compositeInto(dst, renderPaint(p, r, undefined, doc.bounds), { mode, opacity, mask: cov, x: r.x, y: r.y, w: r.w });
  unpremultiply(dst);
  if (alpha) for (let i = 0; i < alpha.length; i++) dst[i * 4 + 3] = alpha[i]!;
  l.raster.write(r.x, r.y, r.w, r.h, dst);
}

/** A band along the edge of `base` (doc-size coverage) `w` px wide: inside, centered or outside (select.expand / contract). */
export function edgeBand(doc: ImageDocument, base: Mask, w: number, where: "inside" | "center" | "outside"): { cov: Float32Array; rect: Rect } | null {
  const keep = doc.selection;
  const grown = (n: number): Mask | null => {
    doc.selection = base.clone();
    if (n) select.expand(doc, n);
    return doc.selection;
  };
  const out = where === "inside" ? base : grown(where === "center" ? Math.ceil(w / 2) : w);
  const inn = where === "outside" ? base : grown(-(where === "center" ? Math.floor(w / 2) : w));
  doc.selection = keep;
  const b = out?.bounds();
  if (!out || !b) return null;
  const cov = new Float32Array(b.w * b.h);
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) cov[y * b.w + x] = Math.max(0, out.get(b.x + x, b.y + y) - (inn ? inn.get(b.x + x, b.y + y) : 0)) / 255;
  return { cov, rect: b };
}

/** The composite of a region as straight RGBA floats (pattern and brush sources). */
function straight(doc: ImageDocument, r: Rect): Float32Array {
  return unpremultiply(renderRegion(doc, r));
}

const opts = <T extends string>(o: [T, string][]): Opt<T>[] => o.map(([value, label]) => ({ value, label }));

export default function editDialogs(ed: Editor, req: DialogRequest, _ctx: DialogContext): Promise<unknown> | undefined {
  const doc = ed.doc;
  if (!doc) { nothing(ed, req.what); return undefined; }
  switch (req.what) {
    case "fill": return fillDialog(ed, doc);
    case "stroke": return strokeDialog(ed, doc);
    case "fade": return fadeDialog(ed, doc);
    case "contentFill": return contentFillDialog(ed, doc);
    case "generativeFill": return generativeDialog(ed, doc);
    case "definePattern": case "defineBrush": return defineDialog(ed, doc, req.what);
    case "patternFill": return patternFillDialog(ed, doc);
    case "contentScale": return contentScaleDialog(ed, doc);
    case "autoAlign": return alignDialog(ed, doc);
    case "autoBlend": return blendDialog(ed, doc);
  }
  return undefined;
}

// ——— Fill ———

type Contents = "fg" | "bg" | "color" | "content" | "pattern" | "black" | "gray" | "white";
function fillDialog(ed: Editor, doc: ImageDocument): Promise<unknown> | undefined {
  const l = pixelLayer(doc);
  if (!l) { ed.announce(t`Fill needs an unlocked pixel layer`); return undefined; }
  const id = l.id;
  const contents = signal<Contents>("fg"), custom = signal<RGBA>(untrack(ed.fg)), pat = signal(patterns(ed)[0]!.id), scale = signal(100);
  const mode = signal<BlendMode>("normal"), opacity = signal(1), keep = signal(l.locks.transparency), on = signal(true);
  const paintOf = (): Paint | null => {
    const c = contents();
    if (c === "content") return null;
    if (c === "pattern") { const p = patterns(ed).find((x) => x.id === pat()) ?? patterns(ed)[0]!; return { type: "pattern", pattern: p, scale: scale() / 100 }; }
    const color: RGBA = c === "fg" ? ed.fg() : c === "bg" ? ed.bg() : c === "color" ? custom() : c === "black" ? [0, 0, 0, 1] : c === "gray" ? [0.5, 0.5, 0.5, 1] : [1, 1, 1, 1];
    return { type: "solid", color };
  };
  const p = preview(doc, "Fill", () => {
    const layer = doc.find(id) as PixelLayer | null, pt = untrack(paintOf);
    if (!layer || !pt) return;
    const r = doc.selection?.bounds() ?? doc.bounds;
    paintArea(doc, layer, r, coverage(doc.selection, r), pt, untrack(mode), untrack(opacity), untrack(keep));
  });
  const live = livePreview(p, () => on() && contents() !== "content", () => [paintOf(), mode(), opacity(), keep()]);
  return dialog(ed, {
    title: t`Fill`, size: "sm", class: "m-pe-fill",
    extra: () => previewToggle(on),
    onOk: () => {
      if (untrack(contents) === "content") { p.stop(); contentAwareFill(ed, doc); }
      else live.onOk();
      ed.announce(t`Filled`);
      return true;
    },
    live,
    body: () => [
      section(t`Contents`,
        pickRow(t`Contents`, contents, opts<Contents>([["fg", t`Foreground Color`], ["bg", t`Background Color`], ["color", t`Color…`], ["content", t`Content-Aware`], ["pattern", t`Pattern`], ["black", t`Black`], ["gray", t`50% Gray`], ["white", t`White`]])),
        () => (contents() === "color" ? colorRow(t`Color`, custom) : null),
        () => (contents() === "pattern" ? [pickRow(t`Pattern`, pat, patterns(ed).map((x) => ({ value: x.id, label: t(x.name ?? x.id) }))), sliderRow(t`Scale`, scale, { min: 1, max: 1000, suffix: "%" })] : null)),
      section(t`Blending`,
        pickRow(t`Mode`, mode, blendOptions), sliderRow(t`Opacity`, pct(opacity), { min: 0, max: 100, suffix: "%" }),
        row(t`Preserve Transparency`, () => check(keep, t`Preserve Transparency`))),
    ],
  });
}

// ——— Stroke ———

function strokeDialog(ed: Editor, doc: ImageDocument): Promise<unknown> | undefined {
  const l = pixelLayer(doc);
  if (!l) { ed.announce(t`Stroke needs an unlocked pixel layer`); return undefined; }
  const id = l.id;
  const width = signal(3), color = signal<RGBA>(untrack(ed.fg)), where = signal<"inside" | "center" | "outside">("center");
  const mode = signal<BlendMode>("normal"), opacity = signal(1), keep = signal(false), on = signal(true);
  const p = preview(doc, "Stroke", () => {
    const layer = doc.find(id) as PixelLayer | null;
    if (!layer) return;
    const base = doc.selection ?? select.layerAlphaMask(doc, id);
    const band = edgeBand(doc, base, Math.max(1, untrack(width)), untrack(where));
    if (band) paintArea(doc, layer, band.rect, band.cov, { type: "solid", color: untrack(color) }, untrack(mode), untrack(opacity), untrack(keep));
  });
  const live = livePreview(p, () => on(), () => [width(), color(), where(), mode(), opacity(), keep()]);
  return dialog(ed, {
    title: t`Stroke`, size: "sm", class: "m-pe-stroke", extra: () => previewToggle(on),
    onOk: () => { live.onOk(); ed.announce(t`Stroked ${untrack(width)} px`); return true; }, live,
    body: () => [
      section(t`Stroke`, numRow(t`Width`, width, { min: 1, max: 250, suffix: "px" }), colorRow(t`Color`, color)),
      section(t`Location`, seg(where, opts([["inside", t`Inside`], ["center", t`Center`], ["outside", t`Outside`]]), t`Location`)),
      section(t`Blending`, pickRow(t`Mode`, mode, blendOptions), sliderRow(t`Opacity`, pct(opacity), { min: 0, max: 100, suffix: "%" }),
        row(t`Preserve Transparency`, () => check(keep, t`Preserve Transparency`))),
    ],
  });
}

// ——— Fade ———

function fadeDialog(ed: Editor, doc: ImageDocument): Promise<unknown> | undefined {
  const l = pixelLayer(doc), last = doc.history.steps[doc.history.index - 1];
  if (!l || !last) { ed.announce(t`Nothing to fade`); return undefined; }
  const id = l.id;
  // the active layer before and after the last step (undo, read, redo)
  const r = doc.bounds, after = l.raster.read(r.x, r.y, r.w, r.h);
  doc.undo();
  const prev = doc.find(id);
  const before = prev && hasRaster(prev) ? prev.raster.read(r.x, r.y, r.w, r.h) : new Float32Array(after.length);
  doc.redo();
  const mode = signal<BlendMode>("normal"), opacity = signal(1), on = signal(true);
  const p = preview(doc, `Fade ${last.label}`, () => {
    const layer = doc.find(id);
    if (!layer || !hasRaster(layer)) return;
    const dst = premultiply(before.slice());
    compositeInto(dst, after, { mode: untrack(mode), opacity: untrack(opacity), x: r.x, y: r.y, w: r.w });
    layer.raster.write(r.x, r.y, r.w, r.h, unpremultiply(dst));
  });
  const live = livePreview(p, () => on(), () => [mode(), opacity()]);
  return dialog(ed, {
    title: t`Fade`, size: "sm", extra: () => previewToggle(on),
    onOk: () => { live.onOk(); return true; }, live,
    body: () => [
      h("p", { class: "m-pe-dlg-note" }, t`Fades “${t(last.label)}” on ${l.name}.`),
      sliderRow(t`Opacity`, pct(opacity), { min: 0, max: 100, suffix: "%" }),
      pickRow(t`Mode`, mode, blendOptions),
    ],
  });
}

// ——— Content-Aware / Generative Fill ———

function contentFillDialog(ed: Editor, doc: ImageDocument): Promise<unknown> | undefined {
  if (!doc.selection || !pixelLayer(doc)) { ed.announce(t`Content-Aware Fill needs a selection on a pixel layer`); return undefined; }
  const sampleAll = signal(false), out = signal<"current" | "new">("current"), seed = signal(1);
  return dialog(ed, {
    title: t`Content-Aware Fill`, size: "sm", class: "m-pe-cafill",
    onOk: () => {
      const ok = contentAwareFill(ed, doc, { sampleAll: untrack(sampleAll), newLayer: untrack(out) === "new", seed: untrack(seed) });
      ed.announce(ok ? t`Content-aware fill done` : t`Nothing to fill`);
      return true;
    },
    body: () => [
      h("p", { class: "m-pe-dlg-note" }, t`Fills the selection with texture taken from around it.`),
      row(t`Sampling`, () => check(sampleAll, t`Sample all layers`)),
      numRow(t`Variation`, seed, { min: 1, max: 999 }),
      row(t`Output to`, () => seg(out, opts([["current", t`Current Layer`], ["new", t`New Layer`]]), t`Output to`)),
    ],
  });
}

/** The hook a generative plug-in sets on `ed.shared.ai`: pixels for `rect` (straight RGBA floats) from a prompt. */
export type GenerativeFill = (pixels: { width: number; height: number; data: Float32Array }, rect: Rect, prompt: string) => Promise<{ width: number; height: number; data: Float32Array } | null>;

function generativeDialog(ed: Editor, doc: ImageDocument): Promise<unknown> | undefined {
  const gen = (ed.shared.ai as { generativeFill?: GenerativeFill } | undefined)?.generativeFill;
  const toContent = (): void => { void openDialog(ed, "contentFill"); };
  if (!gen) return dialog(ed, {
    title: t`Generative Fill`, size: "sm", role: "alertdialog", ok: false, cancel: t`Close`,
    body: () => [h("p", { class: "m-pe-dlg-msg" }, t`Generative fill needs an image generation plug-in. Content-Aware Fill fills the selection from the surrounding pixels without one.`)],
    extra: (close) => [h(Button, { variant: "primary", size: "sm", "data-autofocus": "", disabled: () => !doc.selection, onClick: () => { close(); toContent(); } }, t`Content-Aware Fill…`)],
  });
  const sel = doc.selection, r = sel?.bounds();
  if (!sel || !r) { ed.announce(t`Generative Fill needs a selection`); return undefined; }
  const prompt = signal("");
  return dialog(ed, {
    title: t`Generative Fill`, size: "md", ok: t`Generate`,
    onOk: async () => {
      const res = await gen({ width: r.w, height: r.h, data: straight(doc, r) }, r, untrack(prompt));
      if (!res) { ed.announce(t`The plug-in returned nothing`); return false; }
      doc.change("Generative Fill", () => {
        const l = doc.add(doc.newPixelLayer(untrack(prompt).slice(0, 40) || t`Generative Layer`));
        const px = res.data.slice();
        for (let y = 0; y < res.height; y++) for (let x = 0; x < res.width; x++) px[(y * res.width + x) * 4 + 3]! *= sel.get(r.x + x, r.y + y) / 255;
        l.raster.write(r.x, r.y, res.width, res.height, px);
      });
      return true;
    },
    body: () => [h(Textarea, { rows: 3, "aria-label": t`Prompt`, placeholder: t`Describe what to add (empty: fill from the surroundings)`, get value() { return prompt(); }, setValue: (v: string) => prompt.set(v) })],
  });
}

// ——— Define Pattern / Brush ———

function defineDialog(ed: Editor, doc: ImageDocument, what: "definePattern" | "defineBrush"): Promise<unknown> {
  const r = doc.selection?.bounds() ?? doc.bounds;
  const brush = what === "defineBrush";
  const name = signal(brush ? t`Brush ${r.w} px` : t`Pattern ${r.w} × ${r.h}`);
  let canvas: HTMLCanvasElement | undefined;
  const px = straight(doc, r);
  return dialog(ed, {
    title: brush ? t`Brush Name` : t`Pattern Name`, size: "sm",
    onOk: () => {
      const n = untrack(name).trim() || (brush ? t`Brush` : t`Pattern`);
      if (brush) {
        const preset: BrushPreset = { id: newId("br"), name: n, category: "Custom", tip: tipFromRGBA(r.w, r.h, px), size: Math.max(r.w, r.h), spacing: 0.25 };
        ed.shared.brushPresets = [...((ed.shared.brushPresets as BrushPreset[] | undefined) ?? []), preset];
      } else {
        const pt: Pattern = { id: newId("pat"), name: n, width: r.w, height: r.h, pixels: px };
        ed.shared.patterns = [...((ed.shared.patterns as Pattern[] | undefined) ?? []), pt];
      }
      ed.announce(brush ? t`Brush “${n}” defined` : t`Pattern “${n}” defined`);
      return true;
    },
    body: () => {
      effect(() => { if (canvas) paint(canvas, toBytes(premultiply(px.slice())), r.w, r.h); });
      return h("div", { class: "m-pe-define" },
        h("canvas", { class: "m-pe-define-thumb", ref: (c: HTMLCanvasElement) => { canvas = c; paint(c, toBytes(premultiply(px.slice())), r.w, r.h); }, role: "img", "aria-label": t`Source, ${r.w} × ${r.h} px` }),
        textRow(t`Name`, name));
    },
  });
}

// ——— New Fill Layer › Pattern ———

function patternFillDialog(ed: Editor, doc: ImageDocument): Promise<unknown> {
  const all = patterns(ed);
  const pat = signal(all[0]!.id), scale = signal(100), angle = signal(0), name = signal(t`Pattern Fill`), on = signal(true);
  const paintOf = (): Paint => ({ type: "pattern", pattern: all.find((x) => x.id === pat()) ?? all[0]!, scale: scale() / 100, angle: angle() });
  const p = preview(doc, "Pattern Fill", () => { doc.add(doc.newFillLayer(untrack(paintOf), untrack(name))); });
  const live = livePreview(p, () => on(), () => [paintOf(), name()]);
  return dialog(ed, {
    title: t`Pattern Fill`, size: "sm", extra: () => previewToggle(on),
    onOk: () => { live.onOk(); ed.announce(t`Pattern fill layer added`); return true; }, live,
    body: () => [
      textRow(t`Name`, name),
      pickRow(t`Pattern`, pat, all.map((x) => ({ value: x.id, label: t(x.name ?? x.id) }))),
      sliderRow(t`Scale`, scale, { min: 1, max: 1000, suffix: "%" }),
      numRow(t`Angle`, angle, { min: -180, max: 180, suffix: "°" }),
    ],
  });
}

// ——— Content-Aware Scale ———

function contentScaleDialog(ed: Editor, doc: ImageDocument): Promise<unknown> | undefined {
  const l = pixelLayer(doc), b = l?.raster.bounds();
  if (!l || !b) { ed.announce(t`Content-Aware Scale needs a pixel layer with pixels`); return undefined; }
  const wp = signal(100), hp = signal(100), amount = signal(100), skin = signal(false), protect = signal(""), on = signal(false);
  const target = (): Rect => ({ x: b.x, y: b.y, w: Math.max(1, Math.round((b.w * wp()) / 100)), h: Math.max(1, Math.round((b.h * hp()) / 100)) });
  const run = (): void => { contentAwareScale(doc, untrack(target), { amount: untrack(amount), skin: untrack(skin), protectChannel: untrack(protect) || undefined }); };
  const p = preview(doc, "Content-Aware Scale", run);
  const live = livePreview(p, () => on(), () => [target(), amount(), skin(), protect()]);
  return dialog(ed, {
    title: t`Content-Aware Scale`, size: "sm", extra: () => previewToggle(on),
    onOk: () => { live.onOk(); ed.announce(t`Scaled to ${untrack(target).w} × ${untrack(target).h} px`); return true; }, live,
    body: () => [
      numRow(t`Width`, wp, { min: 1, max: 1000, suffix: "%" }), numRow(t`Height`, hp, { min: 1, max: 1000, suffix: "%" }),
      h("p", { class: "m-pe-dlg-note", "aria-live": "polite" }, () => t`${target().w} × ${target().h} px`),
      sliderRow(t`Amount`, amount, { min: 0, max: 100, suffix: "%" }),
      pickRow(t`Protect`, protect, () => [{ value: "", label: t`None` }, ...doc.channels.map((c) => ({ value: c.id, label: c.name }))]),
      row(t`Skin tones`, () => check(skin, t`Protect skin tones`)),
    ],
  });
}

// ——— Auto-Align / Auto-Blend ———

function alignDialog(ed: Editor, doc: ImageDocument): Promise<unknown> | undefined {
  const ids = doc.selected.filter((x) => { const l = doc.find(x); return !!l && hasRaster(l); });
  if (ids.length < 2) { ed.announce(t`Select two or more pixel layers`); return undefined; }
  const proj = signal<AlignProjection>("auto"), ref = signal(ids[0]!);
  return dialog(ed, {
    title: t`Auto-Align Layers`, size: "md",
    onOk: () => { const n = autoAlign(doc, ids, untrack(proj), untrack(ref)); ed.announce(t`${n} layers aligned`); return true; },
    body: () => [
      section(t`Projection`, seg(proj, opts<AlignProjection>([["auto", t`Auto`], ["perspective", t`Perspective`], ["cylindrical", t`Cylindrical`], ["reposition", t`Reposition`]]), t`Projection`)),
      pickRow(t`Reference layer`, ref, ids.map((x) => ({ value: x, label: doc.find(x)?.name ?? x }))),
    ],
  });
}

function blendDialog(ed: Editor, doc: ImageDocument): Promise<unknown> | undefined {
  const ids = doc.selected.filter((x) => { const l = doc.find(x); return !!l && hasRaster(l); });
  if (ids.length < 2) { ed.announce(t`Select two or more pixel layers`); return undefined; }
  const method = signal<"panorama" | "stack">("panorama"), seamless = signal(true);
  return dialog(ed, {
    title: t`Auto-Blend Layers`, size: "sm",
    onOk: () => { const n = autoBlend(doc, ids, { method: untrack(method), seamless: untrack(seamless) }); ed.announce(t`${n} layer masks made`); return true; },
    body: () => [
      section(t`Blend Method`, seg(method, opts([["panorama", t`Panorama`], ["stack", t`Stack Images`]]), t`Blend Method`)),
      row(t`Seamless`, () => check(seamless, t`Seamless Tones and Colors`)),
    ],
  });
}

