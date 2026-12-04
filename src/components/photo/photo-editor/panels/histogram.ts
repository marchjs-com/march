// The Histogram panel: march/image's `histogram` of the composite (or of the active layer alone, or of the selection),
// drawn by ImageHistogram (colors, RGB, luminosity or one row per channel, clipping warnings), and its statistics for
// the chosen channel: mean, standard deviation, median, pixels; pointing at the graph reads a level's count and
// percentile. The picture is sampled down (at most 512 px a side) and recounted a moment after the document changes.
import { signal, effect, untrack } from "../../../../core/reactive.ts";
import { h } from "../../../../dom/h.ts";
import { t } from "../../../../core/i18n.ts";
import { Select } from "../../../forms/select/index.ts";
import { ImageHistogram, type HistogramMode } from "../../image-histogram/index.ts";
import { histogram, meanOf, percentile, type Histogram } from "../../../../image/analysis.ts";
import { toLinear, type Raster } from "../../../../image/raster.ts";
import type { Rect } from "../../../../image/doc/index.ts";
import type { DocEntry, Editor } from "../editor.ts";
import { forActive, compositeThumb, layerThumb, fitSize, soon, moving } from "./common.ts";

export type HistogramChannel = "l" | "r" | "g" | "b";
export type HistogramSourceKind = "image" | "layer" | "selection";

/** A sampled straight sRGB-encoded picture → a linear Raster (what march/image's histogram reads). */
export function toRaster(px: Float32Array, w: number, hgt: number): Raster {
  const data = new Float32Array(px.length);
  for (let i = 0; i < px.length; i += 4) { data[i] = toLinear(px[i]!); data[i + 1] = toLinear(px[i + 1]!); data[i + 2] = toLinear(px[i + 2]!); data[i + 3] = px[i + 3]!; }
  return { width: w, height: hgt, data, space: "srgb" };
}

export interface HistogramStats { mean: number; std: number; median: number; pixels: number }
/** Mean, standard deviation and median (levels 0–255) of one channel's bins. */
export function statsOf(bins: Uint32Array): HistogramStats {
  let n = 0, s2 = 0;
  for (const c of bins) n += c;
  const mean = meanOf(bins);
  for (let i = 0; i < bins.length; i++) s2 += bins[i]! * (i - mean) * (i - mean);
  return { mean, std: n ? Math.sqrt(s2 / n) : 0, median: percentile(bins, 0.5), pixels: n };
}

/** The histogram of a document region / layer, sampled down to at most `max` px a side. */
export function docHistogram(e: DocEntry, source: HistogramSourceKind, max = 512): Histogram {
  const doc = e.doc;
  const r: Rect = source === "selection" && doc.selection ? doc.selection.bounds() ?? doc.bounds : doc.bounds;
  const [tw, th] = fitSize(r.w, r.h, Math.min(max, Math.max(r.w, r.h)));
  const l = doc.active;
  const px = source === "layer" && l ? layerThumb(doc, l, tw, th) : compositeThumb(doc, tw, th, r);
  if (source === "selection" && doc.selection) {
    const m = doc.selection;
    for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) {
      const k = m.get(r.x + Math.floor(((x + 0.5) * r.w) / tw), r.y + Math.floor(((y + 0.5) * r.h) / th));
      if (k < 128) px[(y * tw + x) * 4 + 3] = 0;
    }
  }
  return histogram(toRaster(px, tw, th));
}

export default function HistogramPanel(ed: Editor): Element {
  return forActive(ed, "m-pe-histogram", t`Histogram`, (e) => histogramOf(ed, e));
}

function histogramOf(ed: Editor, e: DocEntry): unknown {
  const doc = e.doc;
  const mode = signal<HistogramMode>("overlay");
  const channel = signal<HistogramChannel>("l");
  const source = signal<HistogramSourceKind>("image");
  const hist = signal<Histogram | null>(null);
  const busy = signal(false);
  const hover = signal<number | null>(null);
  const key = {};
  const recount = (): void => { busy.set(true); soon(key, () => { hist.set(docHistogram(e, untrack(source))); busy.set(false); }, 250); };
  effect(() => { e.rev(); source(); recount(); });
  hist.set(docHistogram(e, "image"));

  const binsOf = (hg: Histogram, c: HistogramChannel): Uint32Array => (c === "l" ? hg.l : c === "r" ? hg.r : c === "g" ? hg.g : hg.b);
  const stats = (): HistogramStats | null => { const hg = hist(); return hg ? statsOf(binsOf(hg, channel())) : null; };
  const fmt = (v: number): string => (Math.round(v * 100) / 100).toFixed(2);

  const graph = h("div", {
    class: "m-pe-hgraph",
    onPointerMove: (ev: PointerEvent) => { const r = (ev.currentTarget as HTMLElement).getBoundingClientRect(); if (r.width > 0) hover.set(Math.max(0, Math.min(255, Math.round(((ev.clientX - r.left) / r.width) * 255)))); },
    onPointerLeave: () => hover.set(null),
  }, h(ImageHistogram, {
    get source() { return hist(); }, get mode() { return mode(); }, height: 110, label: t`Histogram`, motion: moving(ed),
    onClip: (side: "low" | "high", on: boolean) => { ed.shared.clipWarning = { ...((ed.shared.clipWarning as object | undefined) ?? {}), [side]: on }; doc.invalidate(null, false, true); },
  }));

  const stat = (label: string, value: () => string): Element[] => [h("dt", {}, label), h("dd", {}, value)];
  return [
    h("div", { class: "m-pe-hbar" },
      h(Select, {
        size: "sm" as const, placeholder: false as const, class: "m-pe-hselect", "aria-label": t`Display`,
        options: () => [{ value: "overlay", label: t`Colors` }, { value: "rgb", label: t`RGB` }, { value: "luma", label: t`Luminosity` }, { value: "channels", label: t`All channels` }],
        get value() { return mode(); }, setValue: (v: string | null) => { if (v) mode.set(v as HistogramMode); },
      }),
      h(Select, {
        size: "sm" as const, placeholder: false as const, class: "m-pe-hselect", "aria-label": t`Source`,
        options: () => [{ value: "image", label: t`Entire image` }, { value: "layer", label: t`Selected layer` }, { value: "selection", label: t`Selection` }],
        get value() { return source(); }, setValue: (v: string | null) => { if (v) { source.set(v as HistogramSourceKind); ed.announce(t`Histogram source changed`); } },
      }),
    ),
    graph,
    h("div", { class: "m-pe-hbar" },
      h(Select, {
        size: "sm" as const, placeholder: false as const, class: "m-pe-hselect", "aria-label": t`Statistics channel`,
        options: () => [{ value: "l", label: t`Luminosity` }, { value: "r", label: t`Red` }, { value: "g", label: t`Green` }, { value: "b", label: t`Blue` }],
        get value() { return channel(); }, setValue: (v: string | null) => { if (v) channel.set(v as HistogramChannel); },
      }),
      h("span", { class: "m-pe-hbusy", "aria-live": "polite" }, () => (busy() ? t`Updating…` : "")),
    ),
    h("dl", { class: "m-pe-hstats", "aria-label": t`Statistics` },
      ...stat(t`Mean`, () => fmt(stats()?.mean ?? 0)),
      ...stat(t`Std dev`, () => fmt(stats()?.std ?? 0)),
      ...stat(t`Median`, () => String(stats()?.median ?? 0)),
      ...stat(t`Pixels`, () => String(stats()?.pixels ?? 0)),
      ...stat(t`Level`, () => (hover() == null ? "—" : String(hover()))),
      ...stat(t`Count`, () => { const v = hover(), hg = hist(); return v == null || !hg ? "—" : String(binsOf(hg, untrack(channel))[v] ?? 0); }),
      ...stat(t`Percentile`, () => {
        const v = hover(), hg = hist();
        if (v == null || !hg) return "—";
        const b = binsOf(hg, channel());
        let below = 0, all = 0;
        for (let i = 0; i < b.length; i++) { all += b[i]!; if (i <= v) below += b[i]!; }
        return all ? `${fmt((below / all) * 100)} %` : "—";
      }),
    ),
  ];
}
