// Image menu dialogs: Mode (Indexed Color and Bitmap ask; the others convert at once), Bits/Channel, Assign Profile,
// Convert to Profile (the document color module), Apply Image, Calculations, New Adjustment Layer (the op's parameters
// from march/image's op registry) and the Color Picker (March's ColorPicker) for the foreground / background colors.
import { signal, effect, untrack, type Signal } from "../../../../core/reactive.ts";
import { h } from "../../../../dom/h.ts";
import { t } from "../../../../core/i18n.ts";
import { Button } from "../../../actions/button/index.ts";
import { ColorPicker } from "../../../composite/color-picker/index.ts";
import {
  color, adjustments, getFilter, defaultParams, ensureDocOps, renderRegion, renderLayer, compositeInto, premultiply, unpremultiply, newId, hasRaster, Mask,
  type ImageDocument, type ColorMode, type BitDepth, type BlendMode, type RGBA,
} from "../../../../image/doc/index.ts";
import type { Editor } from "../editor.ts";
import type { DialogRequest, DialogContext } from "./index.ts";
import {
  dialog, preview, livePreview, previewToggle, row, numRow, sliderRow, pickRow, textRow, check, seg, section, blendOptions, layerOptions, pct, hex, fromHex, nothing, type Opt,
} from "./kit.ts";
import { prefSignal } from "./preferences.ts";
import { clamp } from "../../../../core/util.ts";

const opts = <T extends string>(o: [T, string][]): Opt<T>[] => o.map(([value, label]) => ({ value, label }));
const MODE_LABEL = (m: ColorMode): string => ({ rgb: t`RGB Color`, gray: t`Grayscale`, cmyk: t`CMYK Color`, lab: t`Lab Color`, indexed: t`Indexed Color`, bitmap: t`Bitmap` }[m]);

export default async function imageDialogs(ed: Editor, req: DialogRequest, _ctx: DialogContext): Promise<unknown> {
  if (req.what === "picker") return pickerDialog(ed, req.data === "bg" ? "bg" : "fg");
  const doc = ed.doc;
  if (!doc) { nothing(ed, req.what); return undefined; }
  switch (req.what) {
    case "mode": return modeDialog(ed, doc, (req.data as ColorMode | undefined) ?? "rgb");
    case "depth": {
      const d = Number(req.data) as BitDepth;
      if (d !== 8 && d !== 16 && d !== 32) return undefined;
      if (doc.depth !== d) { color.setBitDepth(doc, d); ed.announce(t`${d} bits per channel`); }
      return true;
    }
    case "assignProfile": return assignDialog(ed, doc);
    case "convertProfile": return convertDialog(ed, doc);
    case "applyImage": return applyImageDialog(ed, doc);
    case "calculations": return calculationsDialog(ed, doc);
    case "adjustmentLayer": return adjustmentDialog(ed, doc, typeof req.data === "string" ? req.data : undefined);
  }
  return undefined;
}

// ——— Mode / profiles ———

function modeDialog(ed: Editor, doc: ImageDocument, mode: ColorMode): Promise<unknown> | true {
  if (doc.mode === mode) return true;
  const done = (): true => { ed.announce(t`Mode: ${MODE_LABEL(mode)}`); return true; };
  if (mode === "indexed") {
    const colors = signal(256), dither = signal(true);
    return dialog(ed, {
      title: t`Indexed Color`, size: "sm",
      onOk: () => { color.setMode(doc, "indexed", { colors: untrack(colors), dither: untrack(dither) }); return done(); },
      body: () => [numRow(t`Colors`, colors, { min: 2, max: 256 }), row(t`Dither`, () => check(dither, t`Diffusion dither`))],
    });
  }
  if (mode === "bitmap") {
    const method = signal<color.BitmapMethod>("diffusion");
    return dialog(ed, {
      title: t`Bitmap`, size: "sm",
      onOk: () => { color.setMode(doc, "bitmap", { bitmap: untrack(method) }); return done(); },
      body: () => [pickRow(t`Method`, method, opts<color.BitmapMethod>([["threshold", t`50% Threshold`], ["pattern", t`Pattern Dither`], ["diffusion", t`Diffusion Dither`]]))],
    });
  }
  color.setMode(doc, mode);
  return done();
}

const profileOptions = (kind?: "rgb" | "gray"): Opt<string>[] => color.PROFILES.filter((p) => !kind || p.kind === kind).map((p) => ({ value: p.name, label: p.name }));

function assignDialog(ed: Editor, doc: ImageDocument): Promise<unknown> {
  const working = prefSignal(ed, doc.mode === "gray" ? "graySpace" : "rgbSpace");
  const how = signal<"working" | "profile">("profile"), name = signal(doc.profile);
  return dialog(ed, {
    title: t`Assign Profile`, size: "sm",
    onOk: () => {
      const n = untrack(how) === "working" ? untrack(working) : untrack(name);
      if (n !== doc.profile) color.assignProfile(doc, n);
      ed.announce(t`Profile: ${doc.profile}`);
      return true;
    },
    body: () => [
      h("p", { class: "m-pe-dlg-note" }, t`Keeps the pixel numbers; colors may look different.`),
      row(t`Assign`, () => seg(how, opts([["working", t`Working space`], ["profile", t`Profile`]]), t`Assign`)),
      () => (how() === "working" ? h("p", { class: "m-pe-dlg-note" }, t`Working space: ${working()}`) : pickRow(t`Profile`, name, profileOptions())),
    ],
  });
}

function convertDialog(ed: Editor, doc: ImageDocument): Promise<unknown> {
  const dest = signal(profileOptions().find((p) => p.value !== doc.profile)?.value ?? doc.profile);
  const intent = signal<color.Intent>(prefSignal(ed, "intent").peek() as color.Intent);
  return dialog(ed, {
    title: t`Convert to Profile`, size: "sm",
    onOk: () => { if (untrack(dest) !== doc.profile) color.convertToProfile(doc, untrack(dest), untrack(intent)); ed.announce(t`Converted to ${doc.profile}`); return true; },
    body: () => [
      section(t`Source Space`, h("p", { class: "m-pe-dlg-note" }, t`Profile: ${doc.profile}`)),
      section(t`Destination Space`, pickRow(t`Profile`, dest, profileOptions())),
      section(t`Conversion Options`, pickRow(t`Intent`, intent, color.INTENTS.map((i) => ({ value: i.value, label: t(i.label) })))),
    ],
  });
}

// ——— Apply Image / Calculations ———

type Channel = "rgb" | "red" | "green" | "blue" | "gray" | "alpha";
const CHANNELS = (): Opt<Channel>[] => opts([["rgb", t`RGB`], ["red", t`Red`], ["green", t`Green`], ["blue", t`Blue`], ["gray", t`Gray`], ["alpha", t`Transparency`]]);
const MERGED = "__merged";
const sourceOptions = (doc: ImageDocument): Opt<string>[] => [{ value: MERGED, label: t`Merged` }, ...layerOptions(doc, (l) => l.kind !== "group" && l.kind !== "artboard")];

/** Straight RGBA of a source (the composite or one layer) over the canvas. */
function sourcePixels(doc: ImageDocument, id: string): Float32Array {
  if (id === MERGED) return unpremultiply(renderRegion(doc, doc.bounds));
  const l = doc.find(id);
  return l ? renderLayer(doc, l, doc.bounds) : new Float32Array(doc.width * doc.height * 4);
}
/** One channel of straight RGBA as a 0–1 value per pixel (gray = luminance). */
const channelValue = (px: Float32Array, i: number, c: Channel): number =>
  c === "red" ? px[i]! : c === "green" ? px[i + 1]! : c === "blue" ? px[i + 2]! : c === "alpha" ? px[i + 3]! : 0.2126 * px[i]! + 0.7152 * px[i + 1]! + 0.0722 * px[i + 2]!;

function applyImageDialog(ed: Editor, doc: ImageDocument): Promise<unknown> | undefined {
  const target = doc.active;
  if (!target || target.kind !== "pixel" || target.locks.pixels) { ed.announce(t`Apply Image needs an unlocked pixel layer`); return undefined; }
  const id = target.id;
  const src = signal(MERGED), ch = signal<Channel>("rgb"), invert = signal(false);
  const mode = signal<BlendMode>("multiply"), opacity = signal(1), keep = signal(false), on = signal(true);
  const live = livePreview(preview(doc, "Apply Image", () => {
    const l = doc.find(id);
    if (!l || !hasRaster(l)) return;
    const r = doc.bounds, s = sourcePixels(doc, untrack(src)), c = untrack(ch), inv = untrack(invert);
    for (let i = 0; i < s.length; i += 4) {
      if (c !== "rgb") { const v = channelValue(s, i, c); s[i] = s[i + 1] = s[i + 2] = v; if (c === "alpha") s[i + 3] = 1; }
      if (inv) { s[i] = 1 - s[i]!; s[i + 1] = 1 - s[i + 1]!; s[i + 2] = 1 - s[i + 2]!; }
    }
    const dst = premultiply(l.raster.read(r.x, r.y, r.w, r.h)), alpha = untrack(keep) ? dst.filter((_v, i) => (i & 3) === 3) : null;
    let mask: Float32Array | null = null;
    if (doc.selection) { mask = new Float32Array(r.w * r.h); for (let i = 0; i < mask.length; i++) mask[i] = doc.selection.data[i]! / 255; }
    compositeInto(dst, s, { mode: untrack(mode), opacity: untrack(opacity), mask, x: 0, y: 0, w: r.w });
    unpremultiply(dst);
    if (alpha) for (let i = 0; i < alpha.length; i++) dst[i * 4 + 3] = alpha[i]!;
    l.raster.write(r.x, r.y, r.w, r.h, dst);
  }), () => on(), () => [src(), ch(), invert(), mode(), opacity(), keep()]);
  return dialog(ed, {
    title: t`Apply Image`, size: "md", live, extra: () => previewToggle(on),
    onOk: () => { live.onOk(); ed.announce(t`Image applied to ${target.name}`); return true; },
    body: () => [
      section(t`Source`, pickRow(t`Layer`, src, sourceOptions(doc)), pickRow(t`Channel`, ch, CHANNELS()), row(t`Invert`, () => check(invert, t`Invert`))),
      section(t`Target: ${target.name}`, pickRow(t`Blending`, mode, blendOptions), sliderRow(t`Opacity`, pct(opacity), { min: 0, max: 100, suffix: "%" }),
        row(t`Preserve Transparency`, () => check(keep, t`Preserve Transparency`))),
    ],
  });
}

type Result = "channel" | "selection" | "document";
function calculationsDialog(ed: Editor, doc: ImageDocument): Promise<unknown> {
  const src = (): { layer: Signal<string>; ch: Signal<Channel>; inv: Signal<boolean> } => ({ layer: signal(MERGED), ch: signal<Channel>("gray"), inv: signal(false) });
  const a = src(), b = src();
  const mode = signal<BlendMode>("multiply"), opacity = signal(1), result = signal<Result>("channel");
  const plane = (s: typeof a): Float32Array => {
    const px = sourcePixels(doc, untrack(s.layer)), c = untrack(s.ch), inv = untrack(s.inv), out = new Float32Array(px.length);
    for (let i = 0; i < px.length; i += 4) { let v = channelValue(px, i, c === "rgb" ? "gray" : c); if (inv) v = 1 - v; out[i] = out[i + 1] = out[i + 2] = v; out[i + 3] = 1; }
    return out;
  };
  const group = (label: string, s: typeof a): unknown => section(label, pickRow(t`Layer`, s.layer, sourceOptions(doc)), pickRow(t`Channel`, s.ch, CHANNELS().filter((c) => c.value !== "rgb")), row(t`Invert`, () => check(s.inv, t`Invert`)));
  return dialog(ed, {
    title: t`Calculations`, size: "md",
    onOk: () => {
      const dst = plane(b);
      compositeInto(dst, plane(a), { mode: untrack(mode), opacity: untrack(opacity) });
      const m = new Mask(doc.width, doc.height);
      for (let i = 0; i < m.data.length; i++) m.data[i] = Math.round(clamp(dst[i * 4]!, 0, 1) * 255);
      const r = untrack(result);
      if (r === "document") {
        const e = ed.newDoc({ width: doc.width, height: doc.height, name: t`${doc.name} calculations`, mode: "gray", background: "transparent" });
        const px = new Float32Array(m.data.length * 4);
        for (let i = 0; i < m.data.length; i++) { const v = m.data[i]! / 255; px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = v; px[i * 4 + 3] = 1; }
        e.doc.change("Calculations", () => { const l = e.doc.add(e.doc.newPixelLayer(t`Background`)); l.raster.write(0, 0, doc.width, doc.height, px); });
      } else doc.change("Calculations", () => {
        if (r === "selection") doc.selection = m.isEmpty() ? null : m;
        else doc.channels = [...doc.channels, { id: newId("c"), name: t`Alpha ${doc.channels.length + 1}`, mask: m, visible: false, color: [1, 0, 0, 1], opacity: 0.5 }];
      });
      ed.announce(t`Calculations done`);
      return true;
    },
    body: () => [
      group(t`Source 1`, a), group(t`Source 2`, b),
      section(t`Blending`, pickRow(t`Blending`, mode, blendOptions), sliderRow(t`Opacity`, pct(opacity), { min: 0, max: 100, suffix: "%" })),
      pickRow(t`Result`, result, opts<Result>([["channel", t`New Channel`], ["selection", t`Selection`], ["document", t`New Document`]])),
    ],
  });
}

// ——— New adjustment layer ———

/** "color-balance" → "Color Balance" (op ids are English; the UI translates the label). */
export const opLabel = (id: string): string => id.split(/[-_]/).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

async function adjustmentDialog(ed: Editor, doc: ImageDocument, first?: string): Promise<unknown> {
  if (first) { try { await ensureDocOps([first]); } catch { /* unknown op: listed as not available */ } }
  const list = (): Opt<string>[] => adjustments().map((f) => ({ value: f.id, label: t(opLabel(f.id)) })).sort((x, y) => x.label.localeCompare(y.label));
  const id = signal(first && getFilter(first) ? first : list()[0]?.value ?? "");
  if (!id.peek()) { ed.announce(t`No adjustments are available`); return undefined; }
  const params = signal<Record<string, unknown>>(defaultParams(id.peek()));
  const name = signal(t(opLabel(id.peek()))), blend = signal<BlendMode>("normal"), opacity = signal(1), clip = signal(false), on = signal(true);
  const live = livePreview(preview(doc, "New Adjustment Layer", () => {
    const l = doc.add(doc.newAdjustment(untrack(id), { ...untrack(params) }, untrack(name)));
    l.blend = untrack(blend); l.opacity = untrack(opacity); l.clip = untrack(clip);
  }), () => on(), () => [id(), params(), name(), blend(), opacity(), clip()]);
  const param = (k: string): Signal<number> => {
    const s = (() => Number(params()[k] ?? 0)) as unknown as Signal<number>;
    return Object.assign(s, { peek: () => Number(untrack(params)[k] ?? 0), set: (v: number) => { params.set({ ...untrack(params), [k]: v }); return v; }, update: () => 0, signal: true as const });
  };
  return dialog(ed, {
    title: t`New Adjustment Layer`, size: "md", live, extra: () => previewToggle(on),
    onOk: () => { live.onOk(); ed.announce(t`${untrack(name)} adjustment layer added`); return true; },
    body: () => {
      effect(() => { const k = id(); untrack(() => { params.set(defaultParams(k)); name.set(t(opLabel(k))); }); });
      return [
        textRow(t`Name`, name),
        pickRow(t`Adjustment`, id, list),
        row(t`Clipping`, () => check(clip, t`Use Previous Layer to Create Clipping Mask`)),
        pickRow(t`Mode`, blend, blendOptions), sliderRow(t`Opacity`, pct(opacity), { min: 0, max: 100, suffix: "%" }),
        () => {
          const f = getFilter(id());
          const keys = Object.keys(f?.params ?? {});
          return section(t`Settings`, ...(keys.length ? keys.map((k) => { const sp = f!.params[k]!; return sliderRow(t(opLabel(k)), param(k), { min: sp.min, max: sp.max, step: sp.step ?? (sp.max - sp.min > 10 ? 1 : 0.01), ...(sp.unit ? { suffix: sp.unit } : {}) }); })
            : [h("p", { class: "m-pe-dlg-note" }, t`Set this adjustment in the Properties panel.`)]));
        },
      ];
    },
  });
}

// ——— Color Picker ———

function pickerDialog(ed: Editor, which: "fg" | "bg"): Promise<unknown> {
  const start = untrack(which === "fg" ? ed.fg : ed.bg), value = signal(hex(start));
  const rgba = (): RGBA => fromHex(untrack(value), 1);
  return dialog(ed, {
    title: which === "fg" ? t`Color Picker (Foreground Color)` : t`Color Picker (Background Color)`, size: "sm", class: "m-pe-picker",
    onOk: () => { ed.setColor(which, rgba()); ed.announce(which === "fg" ? t`Foreground color ${untrack(value)}` : t`Background color ${untrack(value)}`); return true; },
    extra: () => [h(Button, { size: "sm", variant: "secondary", "data-add-swatch": "", onClick: () => { ed.swatches.set([...untrack(ed.swatches), rgba()]); ed.announce(t`Added to swatches`); } }, t`Add to Swatches`)],
    body: () => [
      h(ColorPicker, {
        alpha: false, eyedropper: true, contrast: false,
        palettes: [{ label: t`Swatches`, colors: untrack(ed.swatches).slice(0, 48).map((c) => hex(c)) }],
        get value() { return value(); }, setValue: (v: string) => value.set(v),
      }),
      h("div", { class: "m-pe-picker-compare", "aria-hidden": "true" },
        h("span", { class: "m-pe-picker-new", style: () => ({ background: value() }) }),
        h("span", { class: "m-pe-picker-old", style: { background: hex(start) } })),
    ],
  });
}


