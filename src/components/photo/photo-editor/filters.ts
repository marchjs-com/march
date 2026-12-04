// Filter menu and Image › Adjustments, built from the march/image op registry: every op the engine has (and every op
// a plugin defines) becomes a command. Running one opens a parameter dialog with a live preview on the canvas; OK is
// one undo step. On a smart object the op becomes a smart filter (non-destructive); "Layer › New Adjustment Layer"
// adds a color op as an adjustment layer.

import { untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t } from "../../../core/i18n.ts";
import { openDialog } from "../../overlays/dialog/index.ts";
import { Slider } from "../../forms/slider/index.ts";
import { Checkbox } from "../../forms/checkbox/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Field } from "../../../forms/field.ts";
import { filters, getFilter, defaultParams, runFilter, hasRaster, type FilterInfo, type ImageDocument, type Layer, type SmartLayer } from "../../../image/doc/index.ts";
import type { Editor, EditorCommand } from "./editor.ts";

/** English names of the engine's ops (an op without one shows its id in title case). */
export const OP_LABELS: Record<string, string> = {
  exposure: "Exposure", brightness: "Brightness", contrast: "Contrast", highlights: "Highlights", shadows: "Shadows",
  whites: "Whites", blacks: "Blacks", temperature: "Temperature", tint: "Tint", vibrance: "Vibrance", saturation: "Saturation",
  hue: "Hue", levels: "Levels", curves: "Curves", hueSaturation: "Hue/Saturation", colorBalance: "Color Balance",
  blackWhite: "Black & White", photoFilter: "Photo Filter", channelMixer: "Channel Mixer", colorLookup: "Color Lookup",
  invert: "Invert", posterize: "Posterize", threshold: "Threshold", gradientMap: "Gradient Map", selectiveColor: "Selective Color",
  brightnessContrast: "Brightness/Contrast", clarity: "Clarity", texture: "Texture", dehaze: "Dehaze", sharpen: "Sharpen",
  blur: "Gaussian Blur", vignette: "Vignette", grain: "Add Noise", noise: "Reduce Noise",
};
export const opLabel = (id: string): string => OP_LABELS[id] ?? id.replace(/[-_]/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase());

/** Filter menu group of an op by its kind. */
const menuOf = (f: FilterInfo): string => (f.kind === "color" ? "Image/Adjustments" : f.kind === "geometry" ? "Filter/Distort" : f.kind === "pixel" ? "Filter/Render" : "Filter/Other");

/** Apply an op to the active layer's pixels (inside the selection), destructively. */
export function applyOp(doc: ImageDocument, l: Layer, id: string, params: Record<string, unknown>, mix = 1): void {
  if (!hasRaster(l)) return;
  const r = doc.selection?.bounds() ?? doc.bounds;
  const px = l.raster.read(r.x, r.y, r.w, r.h);
  const out = runFilter(id, { width: r.w, height: r.h, data: px }, params, { rect: r, doc: { width: doc.width, height: doc.height, dpi: doc.dpi }, scale: 1 }, mix);
  if (out.width !== r.w || out.height !== r.h) return;
  const o = out.data;
  if (doc.selection) {
    for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
      const k = doc.selection.get(r.x + x, r.y + y) / 255, i = (y * r.w + x) * 4;
      for (let c = 0; c < 4; c++) o[i + c] = px[i + c]! + (o[i + c]! - px[i + c]!) * k;
    }
  }
  if (l.locks.transparency) for (let i = 3; i < o.length; i += 4) o[i] = px[i]!;
  l.raster.write(r.x, r.y, r.w, r.h, o);
}

/** The parameter dialog of an op: sliders from its specs, live preview, OK = one step. */
export async function opDialog(ed: Editor, id: string, mode: "apply" | "smart" | "adjust"): Promise<void> {
  const doc = ed.doc, f = getFilter(id);
  if (!doc || !f) return;
  const params: Record<string, unknown> = { ...defaultParams(id) };
  const label = t(opLabel(id));
  let preview = true;
  const run = (): void => {
    const l = doc.active;
    if (!l) return;
    if (mode === "adjust") doc.add(doc.newAdjustment(id, { ...params }, label));
    else if (mode === "smart" && l.kind === "smart") (l as SmartLayer).filters = [...(l as SmartLayer).filters, { id, params: { ...params }, enabled: true }];
    else applyOp(doc, l, id, params);
  };
  // the preview is an open history step: redone on every change, dropped on Cancel
  const refresh = (): void => {
    if (doc.history.busy) doc.cancel();
    if (!preview) return;
    doc.begin(label, id);
    run();
    doc.invalidate(null, true, true);
  };
  const sliders = Object.entries(f.params).map(([k, spec]) => h(Field, { label: t(opLabel(k)) },
    h(Slider, {
      min: spec.min, max: spec.max, step: spec.step ?? (spec.max - spec.min) / 200, "aria-label": t(opLabel(k)),
      get value() { return Number(params[k] ?? spec.default); },
      setValue: (v: number) => { params[k] = v; refresh(); },
    })));
  refresh();
  const ok = await openDialog<boolean>((close) => h("div", { class: "m-pe-opdialog" },
    ...sliders,
    h(Checkbox, { label: t`Preview`, get value() { return preview; }, setValue: (v: boolean | null) => { preview = !!v; refresh(); } }),
  ), {
    title: label, size: "sm", dismissValue: false,
    footer: (close) => [h(Button, { variant: "secondary", onClick: () => close(false) }, t`Cancel`), h(Button, { variant: "primary", onClick: () => close(true) }, t`OK`)],
  });
  if (doc.history.busy) doc.cancel();
  if (ok) doc.change(label, run, id);
  ed.announce(ok ? label : t`Cancelled`);
}

/** Commands for every registered op (call again when ops are added). */
export function filterCommands(): EditorCommand[] {
  const out: EditorCommand[] = [];
  for (const f of filters()) {
    out.push({
      id: `filter.${f.id}`, label: `${opLabel(f.id)}…`, menu: menuOf(f),
      enabled: (ed) => { const l = ed.doc?.active; return !!l && (hasRaster(l) && !l.locks.pixels || l.kind === "smart"); },
      run: (ed) => { const l = ed.doc?.active; void opDialog(ed, f.id, l?.kind === "smart" ? "smart" : "apply"); },
    });
    if (f.adjustment) out.push({
      id: `adjust.layer.${f.id}`, label: `${opLabel(f.id)}…`, menu: "Layer/New Adjustment Layer",
      enabled: (ed) => !!ed.doc, run: (ed) => { void opDialog(ed, f.id, "adjust"); },
    });
  }
  return out;
}

/** Keep the op commands in step with the registry (plugins may add ops later). */
export function installFilterCommands(ed: Editor): void {
  let off = ed.addCommand(...filterCommands());
  ed.shared.refreshFilters = (): void => { off(); off = ed.addCommand(...filterCommands()); };
  void untrack;
}
