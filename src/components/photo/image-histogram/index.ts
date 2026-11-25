// ImageHistogram (march/photo): the tones of a picture, the way photo editors show them. Folder: src/components/photo/image-histogram/.
//   <ImageHistogram source={raster} mode="overlay" onClip={(side, on) => …} />
// `source` is a march/image Raster, its `histogram()` or an ImageData; the bins are counted once per source (throttled
// while it changes fast) and morph to their new shape on the motion engine. The RGB channels blend (screen on a dark
// ground, multiply on a light one), the luminance is a line over them. Two warning buttons at the ends light up when
// shadows / highlights clip; pressing one asks the editor to show the clipped pixels (`onClip`).
import "./image-histogram.css";
import { signal, computed, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages, locale } from "../../../core/i18n.ts";
import { cx, val, type ClassProp } from "../../../core/util.ts";
import { glyph } from "../../../ui/util.ts";
import { observeSize } from "../../../ui/observe.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { alertTriangle } from "../../../icons/glyphs/alertTriangle.ts";
import { animateValue } from "../../../motion/engine/value.ts";
import type { Playback } from "../../../motion/engine/playback.ts";
import { still } from "../../../motion/engine/parts.ts";
import { histogram, type Histogram } from "../../../image/analysis.ts";
import { fromPixels, type Raster } from "../../../image/raster.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** What the histogram can read. */
export type HistogramSource = Raster | Histogram | ImageData;
/** How the channels are drawn. */
export type HistogramMode = "rgb" | "luma" | "overlay" | "channels";
/** A clipping end: shadows (0) or highlights (255). */
export type ClipSide = "low" | "high";
/** The numbers the spoken summary is made of (shares 0–1). */
export interface HistogramSummary { shadows: number; midtones: number; highlights: number; clipLow: number; clipHigh: number; empty: boolean }

export interface ImageHistogramProps {
  /** The picture: a march/image Raster, its `histogram()` or an ImageData. @tr Resim: march/image Raster'ı, onun `histogram()` sonucu ya da bir ImageData. */
  source?: HistogramSource | null | undefined;
  /** "overlay" (RGB with the luminance line, default), "rgb", "luma" or "channels" (one row each). @tr "overlay" (RGB ve parlaklık çizgisi, varsayılan), "rgb", "luma" ya da "channels" (her biri bir sıra). */
  mode?: HistogramMode | undefined;
  /** The clipping warnings at both ends (buttons that toggle the clip overlay). Default true. @tr İki uçtaki kırpılma uyarıları (kırpılma örtüsünü açıp kapatan düğmeler). Varsayılan true. */
  clipping?: boolean | undefined;
  /** Which clip overlays are on (the buttons' pressed state). @tr Hangi kırpılma örtülerinin açık olduğu (düğmelerin basılı hâli). */
  clip?: { low?: boolean; high?: boolean } | undefined;
  /** Called when a clipping button is pressed: the side and whether its overlay is now on. @tr Bir kırpılma düğmesine basılınca çağrılır: taraf ve örtüsünün şimdi açık olup olmadığı. */
  onClip?: ((side: ClipSide, on: boolean) => void) | undefined;
  /** Share of pixels (0–1) from which an end counts as clipped (the warning lights up). Default 0.001. @tr Bir ucun kırpılmış sayıldığı piksel payı (0–1; uyarı yanar). Varsayılan 0.001. */
  threshold?: number | undefined;
  /** Height in px (default 96; "channels" uses it for all three rows). @tr Yükseklik, px (varsayılan 96; "channels" üç sıranın toplamı için kullanır). */
  height?: number | undefined;
  /** Soften the bins (a small blur over neighbouring tones). Default true. @tr Kutuları yumuşatır (komşu tonlar üzerinde küçük bir bulanıklık). Varsayılan true. */
  smooth?: boolean | undefined;
  /** Accessible name; the spoken summary follows it. Default "Histogram". @tr Erişilebilir ad; sesli özet onu izler. Varsayılan "Histogram". */
  label?: string | undefined;
  /** Animations (bins morphing to a new shape); false turns them off. Reduced motion is respected. @tr Animasyonlar (kutuların yeni biçime akması); false kapatır. Azaltılmış hareket tercihine uyulur. */
  motion?: boolean | undefined;
  /** Your own words for the other texts (any subset). @tr Diğer metinler için kendi sözlerin (istediğin kadarı). */
  labels?: {
    /** The shadow clipping button. */
    clipLow?: string;
    /** The highlight clipping button. */
    clipHigh?: string;
    /** The spoken summary: `(s) => "mostly midtones; 2 % highlights clipped"`. */
    summary?: (s: HistogramSummary) => string;
  } | undefined;
  /** Accessible name (same as `label`). @tr Erişilebilir ad (`label` ile aynı). */
  "aria-label"?: string | undefined;
  /** Extra classes on the root. @tr Köke eklenen ek sınıflar. */
  class?: ClassProp;
}

const isHistogram = (s: HistogramSource): s is Histogram => (s as Histogram).l instanceof Uint32Array;
const isRaster = (s: HistogramSource): s is Raster => (s as Raster).data instanceof Float32Array;
/** The histogram of any source (march/image's own counting). */
export function histogramOf(s: HistogramSource | null | undefined): Histogram | null {
  if (!s) return null;
  if (isHistogram(s)) return s;
  if (isRaster(s)) return histogram(s);
  if ((s as ImageData).data && (s as ImageData).width) return histogram(fromPixels(s as ImageData));
  return null;
}
/** Shares of shadows (0–84), midtones (85–169), highlights (170–255) and clipping. */
export function summarizeHistogram(hg: Histogram | null): HistogramSummary {
  if (!hg || !hg.total) return { shadows: 0, midtones: 0, highlights: 0, clipLow: 0, clipHigh: 0, empty: true };
  let a = 0, b = 0, c = 0;
  for (let i = 0; i < 256; i++) { const n = hg.l[i]!; if (i < 85) a += n; else if (i < 170) b += n; else c += n; }
  const all = a + b + c || 1;
  return { shadows: a / all, midtones: b / all, highlights: c / all, clipLow: hg.clipLow, clipHigh: hg.clipHigh, empty: false };
}

const B = 256, CH = 4; // bins per channel; r, g, b, l
/** Heights 0–1 of every channel (r, g, b, l one after another), softened and scaled to the tallest inner bin. */
function heights(hg: Histogram, smooth: boolean, mode: HistogramMode): number[] {
  const out = new Array<number>(B * CH).fill(0), chans = [hg.r, hg.g, hg.b, hg.l];
  const tmp = new Float32Array(B);
  const peaks = [0, 0, 0, 0];
  chans.forEach((bins, k) => {
    for (let i = 0; i < B; i++) tmp[i] = smooth ? (bins[Math.max(0, i - 1)]! + 2 * bins[i]! + bins[Math.min(B - 1, i + 1)]!) / 4 : bins[i]!;
    for (let i = 0; i < B; i++) { out[k * B + i] = tmp[i]!; if (i > 0 && i < B - 1) peaks[k] = Math.max(peaks[k]!, tmp[i]!); }
  });
  // one scale for the colour channels (they are compared), their own for the rows of "channels" and for luminance
  const rgbPeak = Math.max(peaks[0]!, peaks[1]!, peaks[2]!) || 1;
  for (let k = 0; k < CH; k++) {
    const peak = (mode === "channels" || k === 3 ? peaks[k]! : rgbPeak) || 1;
    for (let i = 0; i < B; i++) out[k * B + i] = Math.min(1, out[k * B + i]! / peak);
  }
  return out;
}

interface Paint { r: string; g: string; b: string; l: string; blend: GlobalCompositeOperation }
/** Theme colours from the CSS variables (read when a shape starts to draw and when the size changes). */
function paintOf(el: Element): Paint {
  const cs = globalThis.getComputedStyle?.(el);
  const v = (n: string, d: string): string => cs?.getPropertyValue(n).trim() || d;
  // a dark ground screens the channels (overlaps get lighter), a light one multiplies them (overlaps get deeper);
  // the ground is dark when the text on it is light (the computed colour is always rgb())
  const m = /(\d+(?:\.\d+)?)[,\s]+(\d+(?:\.\d+)?)[,\s]+(\d+(?:\.\d+)?)/.exec(cs?.color ?? "");
  const dark = m ? 0.2126 * +m[1]! + 0.7152 * +m[2]! + 0.0722 * +m[3]! > 128 : false;
  return { r: v("--m-ih-r", "#e5484d"), g: v("--m-ih-g", "#30a46c"), b: v("--m-ih-b", "#3e63dd"), l: v("--m-ih-l", "#888"), blend: dark ? "screen" : "multiply" };
}

function draw(ctx: CanvasRenderingContext2D, w: number, hh: number, hs: ArrayLike<number>, mode: HistogramMode, p: Paint): void {
  ctx.clearRect(0, 0, w, hh);
  const area = (k: number, top: number, height: number, color: string, alpha: number): void => {
    ctx.globalAlpha = alpha; ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(0, top + height);
    for (let i = 0; i < B; i++) ctx.lineTo((i / (B - 1)) * w, top + height - hs[k * B + i]! * height);
    ctx.lineTo(w, top + height); ctx.closePath(); ctx.fill();
  };
  const colors = [p.r, p.g, p.b];
  if (mode === "channels") {
    const row = hh / 3;
    ctx.globalCompositeOperation = "source-over";
    for (let k = 0; k < 3; k++) area(k, k * row + 1, row - 2, colors[k]!, 0.85);
  } else if (mode === "luma") {
    ctx.globalCompositeOperation = "source-over";
    area(3, 0, hh, p.l, 0.9);
  } else {
    ctx.globalCompositeOperation = p.blend;
    for (let k = 0; k < 3; k++) area(k, 0, hh, colors[k]!, 0.8);
    if (mode === "overlay") {
      ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; ctx.strokeStyle = p.l; ctx.lineWidth = Math.max(1, (globalThis.devicePixelRatio || 1) * 1.25);
      ctx.beginPath();
      for (let i = 0; i < B; i++) { const x = (i / (B - 1)) * w, y = hh - hs[3 * B + i]! * (hh - 1); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
}

/** Histogram of a picture: `<ImageHistogram source={raster} />`. */
export function ImageHistogram(props: ImageHistogramProps): unknown {
  const mode = (): HistogramMode => props.mode ?? "overlay";
  const L = (): NonNullable<ImageHistogramProps["labels"]> => props.labels ?? {};

  // ------------------------------------------------------------------ bins: once per source, throttled
  const hist = signal<Histogram | null>(null);
  // the wait is the component's (not the effect's: a new source must not cancel it)
  let busy = false, dirty = false, timer: ReturnType<typeof setTimeout> | undefined;
  onCleanup(() => clearTimeout(timer));
  const count = (): void => {
    hist.set(histogramOf(untrack(() => val(props.source))));
    busy = true;
    timer = setTimeout(() => { busy = false; if (dirty) { dirty = false; count(); } }, 120);
  };
  effect(() => { void val(props.source); untrack(() => (busy ? (dirty = true) : count())); });
  const stats = computed(() => summarizeHistogram(hist()));

  // ------------------------------------------------------------------ clipping buttons
  const on = { low: signal(!!untrack(() => props.clip?.low)), high: signal(!!untrack(() => props.clip?.high)) };
  effect(() => { const c = props.clip; if (c) untrack(() => { on.low.set(!!c.low); on.high.set(!!c.high); }); });
  const limit = (): number => props.threshold ?? 0.001;
  const clipped = (side: ClipSide): boolean => (side === "low" ? stats().clipLow : stats().clipHigh) >= limit();
  const pct = (n: number): string => { try { return new Intl.NumberFormat(locale(), { style: "percent", maximumFractionDigits: n < 0.01 ? 1 : 0 }).format(n); } catch { return `${Math.round(n * 100)} %`; } };
  const marker = (side: ClipSide): Element => h(IconButton, {
    class: () => cx("m-ih-clip", `m-ih-clip-${side}`, clipped(side) && "is-clipped"), size: "xs", icon: glyph(alertTriangle),
    label: () => {
      const name = side === "low" ? L().clipLow ?? t`Show clipped shadows` : L().clipHigh ?? t`Show clipped highlights`;
      return `${name} (${pct(side === "low" ? stats().clipLow : stats().clipHigh)})`;
    },
    pressed: () => on[side](),
    onClick: () => { const v = !on[side].peek(); on[side].set(v); props.onClip?.(side, v); },
  }) as Element;

  // ------------------------------------------------------------------ spoken summary
  const summary = computed(() => {
    const s = stats();
    if (L().summary) return L().summary!(s);
    if (s.empty) return t`no image`;
    const top = Math.max(s.shadows, s.midtones, s.highlights);
    const parts = [top < 0.5 ? t`tones spread evenly` : top === s.shadows ? t`mostly shadows` : top === s.midtones ? t`mostly midtones` : t`mostly highlights`];
    if (s.clipLow >= limit()) parts.push(t`${pct(s.clipLow)} shadows clipped`);
    if (s.clipHigh >= limit()) parts.push(t`${pct(s.clipHigh)} highlights clipped`);
    return parts.join("; ");
  });

  // ------------------------------------------------------------------ canvas: bins morph on the motion engine
  const canvas = h("canvas", {
    class: "m-ih-canvas", role: "img",
    "aria-label": () => `${props["aria-label"] ?? props.label ?? t`Histogram`}: ${summary()}`,
  }) as HTMLCanvasElement;
  const ctx = typeof canvas.getContext === "function" ? canvas.getContext("2d") : null;
  let shown: number[] = new Array<number>(B * CH).fill(0), size = { w: 0, h: 0 }, paint: Paint | null = null, morph: Playback | null = null;
  const paintNow = (hs: ArrayLike<number>): void => { if (ctx && size.w && size.h) draw(ctx, size.w, size.h, hs, untrack(mode), (paint ??= paintOf(canvas))); };
  observeSize(canvas, ({ width, height }) => {
    const dpr = globalThis.devicePixelRatio || 1, w = Math.round(width * dpr), hh = Math.round(height * dpr);
    if (!w || !hh || (w === size.w && hh === size.h)) return;
    canvas.width = w; canvas.height = hh; size = { w, h: hh }; paint = null;
    paintNow(shown);
  });
  effect(() => {
    const hg = hist(), m = mode(), sm = props.smooth !== false;
    untrack(() => {
      morph?.cancel(); morph = null;
      const to = hg ? heights(hg, sm, m) : new Array<number>(B * CH).fill(0);
      paint = null;
      if (!ctx || still(props.motion)) { shown = to; paintNow(shown); return; }
      const from = shown.slice();
      shown = from;
      morph = animateValue<number[]>(from, to, { duration: 480, easing: "expo", onUpdate: (v) => { shown = v as number[]; paintNow(shown); } });
    });
  });

  const root = h("div", {
    class: () => cx("m-ih", `m-ih-${mode()}`, val(props.class)),
    style: () => ({ "--m-ih-height": props.height ? `${props.height}px` : null }),
  },
  h("div", { class: "m-ih-plot" }, canvas,
    () => (props.clipping === false ? null : [marker("low"), marker("high")])));
  return root;
}
