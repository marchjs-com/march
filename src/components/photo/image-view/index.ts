// ImageView (march/photo): shows an image through an edit list, fast enough to follow a slider. Folder:
// src/components/photo/image-view/.
//   <ImageView src={file} ops={doc.ops} alt="Beach at noon" api={(v) => view = v} />   await view.toBlob({ type: "image/webp" })
// The source is decoded once into a capped base raster. The ops up to the last non-colour op (crop, blur, clarity…)
// run on the CPU in slices and are cached by their JSON; the colour ops after them fuse into one 3D LUT shown on the GPU
// (WebGL2), so a colour slider redraws the full image every frame. Without WebGL2 the same runs on a Canvas 2D; while the
// CPU works a CSS filter preview stands in. While `dragging`, a smaller preview raster is used, then the full one on
// release; each new render crossfades over the last. Press and hold (or hold \) to see the original; compare="split"
// shows it under BeforeAfter's divider, "side" next to the edit.
import "./image-view.css";
import { signal, computed, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { cx, val, uid, setStyle, later, type ClassProp, type MaybeFn, type Handler } from "../../../core/util.ts";
import { owned } from "../../../ui/observe.ts";
import { still } from "../../../motion/engine/parts.ts";
import { play, type Played } from "../../../motion/play.ts";
import { Badge } from "../../data/badge/index.ts";
import { BeforeAfter } from "../../landing/before-after/index.ts";
import { ZoomPan, type ZoomPanProps } from "../zoom-pan/index.ts";
import { drawRaster, rasterFrom, resample, type Raster } from "../../../image/raster.ts";
import { defOf, inert, ensureOps, type ImageOp } from "../../../image/op.ts";
import { render, renderAsync, lutOf, cssPreview } from "../../../image/pipeline.ts";
import { loadImage, type ImageInput } from "../../../image/io.ts";
import { exportImage, type ExportOptions } from "../../../image/export.ts";
import { glView, type GLView } from "../../../image/gl.ts";
import type { ImageDoc } from "../../../image/doc.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** What onRender reports after each drawn frame. */
export interface ImageViewRender {
  width: number;
  height: number;
  /** "webgl" (LUT on the GPU), "canvas" (Canvas 2D) or "css" (CSS filter only). */
  renderer: "webgl" | "canvas" | "css";
  /** Drawn from the smaller preview raster (while dragging). */
  preview: boolean;
}

/** The view's API (the `api` prop). */
export interface ImageViewApi {
  /** The decoded source (long edge capped by maxSide), or null before it loads. */
  original(): Raster | null;
  /** What is on screen now as a raster (preview size while dragging). */
  raster(): Raster | null;
  /** The whole edit list run on the CPU: on the base raster (default) or, with `full` false, on the preview raster. */
  render(full?: boolean): Raster | null;
  /** The edit encoded (PNG / JPEG / WebP / AVIF, quality, width, maxBytes): see march/image exportImage. */
  toBlob(opts?: ExportOptions): Promise<Blob | null>;
  /** A slider drag starts / ends (same as the `dragging` prop): preview resolution in between, full on end. */
  beginDrag(): void;
  endDrag(): void;
  /** Show the original (true) or the edit (false), as holding does. */
  showOriginal(on: boolean): void;
}

/** The ZoomPan options ImageView passes on (`zoom` prop); the content size is the image's. */
export type ImageViewZoom = Pick<ZoomPanProps, "zoom" | "setZoom" | "min" | "max" | "controls" | "wheel" | "pixelGrid" | "onZoom" | "api" | "labels">;

export interface ImageViewProps {
  /** The image: a File / Blob, a URL (CORS-readable), an <img> / canvas / bitmap, or a Raster. @tr Görsel: File / Blob, bir URL (CORS ile okunabilir), <img> / tuval / bitmap ya da bir Raster. */
  src: MaybeFn<ImageInput | Raster | null | undefined>;
  /** The edit list (march/image ops); an accessor stays live. @tr Düzenleme listesi (march/image işlemleri); bir erişimci canlı kalır. */
  ops?: MaybeFn<readonly ImageOp[] | null | undefined>;
  /** An imageDoc(): its ops are shown (wins over `ops`). @tr Bir imageDoc(): işlemleri gösterilir (`ops`'tan önce gelir). */
  doc?: ImageDoc | undefined;
  /** "auto" (default: WebGL2, else Canvas 2D), "webgl", "canvas", or "css" (CSS filters only: instant, approximate). Read once. @tr "auto" (varsayılan: WebGL2, yoksa Canvas 2D), "webgl", "canvas" ya da "css" (yalnız CSS filtreleri: anında, yaklaşık). Bir kez okunur. */
  renderer?: "auto" | "webgl" | "canvas" | "css" | undefined;
  /** How to compare with the original: "hold" (default: press and hold, or hold \), "split" (BeforeAfter divider), "side" (next to each other), "off". @tr Asılla karşılaştırma: "hold" (varsayılan: basılı tut ya da \ tuşunu tut), "split" (BeforeAfter ayırıcısı), "side" (yan yana), "off". */
  compare?: MaybeFn<"hold" | "split" | "side" | "off" | undefined>;
  /** A slider is being dragged: render the smaller preview raster, then full resolution when it turns false. @tr Bir kaydırıcı sürükleniyor: küçük önizleme raster'ı çizilir, false olunca tam çözünürlük. */
  dragging?: MaybeFn<boolean | undefined>;
  /** Long edge of the preview raster used while dragging (default 1024). @tr Sürüklerken kullanılan önizleme raster'ının uzun kenarı (varsayılan 1024). */
  previewSide?: number | undefined;
  /** Long edge the source is decoded to (default 2048); read when the source changes. @tr Kaynağın çözüldüğü uzun kenar (varsayılan 2048); kaynak değişince okunur. */
  maxSide?: number | undefined;
  /** Crossfade between renders in ms (default 220; 0: none). @tr Çizimler arası geçiş süresi, ms (varsayılan 220; 0: yok). */
  crossfade?: number | undefined;
  /** `false` turns every animation off (the crossfade, the original's fade); reduced motion does too. @tr `false` tüm animasyonları kapatır (geçiş, aslın solması); azaltılmış hareket de kapatır. */
  motion?: MaybeFn<boolean | undefined>;
  /** CSS aspect-ratio of the view, e.g. "1 / 1" (default: the image's own). @tr Görünümün CSS aspect-ratio değeri, ör. "1 / 1" (varsayılan: görselin kendi oranı). */
  ratio?: MaybeFn<string | undefined>;
  /** How the image fills a view of another ratio: "contain" (default) or "cover". @tr Görsel başka orandaki görünümü nasıl doldurur: "contain" (varsayılan) ya da "cover". */
  fit?: MaybeFn<"contain" | "cover" | undefined>;
  /** LUT grid size of the colour ops (default 33). @tr Renk işlemlerinin LUT ızgara boyutu (varsayılan 33). */
  lutSize?: number | undefined;
  /** Description of the image (its accessible name). @tr Görselin açıklaması (erişilebilir adı). */
  alt?: MaybeFn<string | undefined>;
  /** The corner chips ("Original" / "Edited"): true (default) or false. @tr Köşe etiketleri ("Asıl" / "Düzenlenmiş"): true (varsayılan) ya da false. */
  badges?: boolean | undefined;
  /** Zoom and pan (ZoomPan) in the "hold" and "off" compare modes: true, or ZoomPan options (zoom / bind via setZoom, min, max, controls, wheel, pixelGrid, onZoom, api, labels). Default false. While on, a drag pans, so holding is the \ key or a long press without moving. @tr "hold" ve "off" karşılaştırma kiplerinde yakınlaştırma ve kaydırma (ZoomPan): true ya da ZoomPan seçenekleri (zoom / setZoom ile bağlama, min, max, controls, wheel, pixelGrid, onZoom, api, labels). Varsayılan false. Açıkken sürükleme kaydırır; aslını görmek için \ tuşu ya da kımıldamadan uzun basma. */
  zoom?: MaybeFn<boolean | ImageViewZoom | undefined>;
  /** Called after each drawn render. @tr Her çizimden sonra çağrılır. */
  onRender?: Handler<[info: ImageViewRender]> | undefined;
  /** Called when the source cannot be loaded or decoded. @tr Kaynak yüklenemediğinde ya da çözülemediğinde çağrılır. */
  onError?: Handler<[error: unknown]> | undefined;
  /** Receives the view's API. @tr Görünümün API'sini alır. */
  api?: ((api: ImageViewApi) => void) | undefined;
  /** Own texts; each falls back to the built-in one. @tr Kendi metinlerin; her biri yerleşik olana döner. */
  labels?: { image?: string; original?: string; edited?: string; hint?: string; loading?: string; error?: string; role?: string } | undefined;
  /** Extra classes on the root element. @tr Kök öğeye eklenen ek sınıflar. */
  class?: ClassProp;
}

const isRaster = (x: unknown): x is Raster => !!x && typeof x === "object" && (x as Raster).data instanceof Float32Array && typeof (x as Raster).width === "number";

/** Split an edit list: the active ops up to the last non-colour one (CPU) and the colour ops after it (one LUT). */
export function splitOps(ops: readonly ImageOp[]): { prefix: ImageOp[]; suffix: ImageOp[] } {
  const on = ops.filter((o) => { const d = defOf(o); return !!d && !inert(o, d); });
  let cut = 0;
  on.forEach((o, i) => { if (defOf(o)!.kind !== "color") cut = i + 1; });
  return { prefix: on.slice(0, cut), suffix: on.slice(cut) };
}

/** A press this long (ms) without moving shows the original while zoomed. */
const LONG_PRESS = 450;
const canvas = (cls: string): HTMLCanvasElement => h("canvas", { class: cls, "aria-hidden": "true" }) as HTMLCanvasElement;
const ctx2d = (c: HTMLCanvasElement): CanvasRenderingContext2D | null => (typeof c.getContext === "function" ? c.getContext("2d") : null);

/** `<ImageView src={file} ops={doc.ops} alt="…" />` */
export function ImageView(props: ImageViewProps): Element {
  const L = (): NonNullable<ImageViewProps["labels"]> => props.labels ?? {};
  const id = uid("m-iv");
  const mode = untrack(() => props.renderer) ?? "auto";
  const base = signal<Raster | null>(null);
  const status = signal<"idle" | "loading" | "error">("idle");
  const busy = signal(false);
  const holding = signal(false);
  const dragSig = signal(false);
  const cssFilter = signal<string | null>(null);
  const compare = (): string => val(props.compare) ?? "hold";
  const dragging = (): boolean => !!val(props.dragging) || dragSig();
  const opsNow = (): readonly ImageOp[] => (props.doc ? props.doc.ops() : val(props.ops) ?? []);
  let natural: [number, number] = [1, 1];
  // the size of what is drawn (ZoomPan's content size)
  const drawnSize = signal<[number, number]>([0, 0]);
  const zoomOpts = (): ImageViewZoom | null => { const z = val(props.zoom); return !z ? null : z === true ? {} : z; };
  const zoomed = (): boolean => !!zoomOpts() && (compare() === "hold" || compare() === "off");

  // the layers: the renderer's canvas, the snapshot that fades out over it, the original (also the CSS preview)
  const front = canvas("m-iv-canvas"), back = canvas("m-iv-fade"), orig = canvas("m-iv-orig");
  let gl: GLView | null | undefined;
  const useGl = (): boolean => {
    if (mode === "canvas" || mode === "css") return false;
    if (gl === undefined) gl = glView(front);
    return !!gl;
  };
  owned(() => gl?.dispose());

  // ------------------------------------------------------------------ LOAD image → base raster (capped)
  let loadCtl: AbortController | null = null;
  const cache = new Map<string, Raster>();
  const remember = (k: string, r: Raster): void => { cache.set(k, r); if (cache.size > 4) cache.delete(cache.keys().next().value!); };
  effect(() => {
    const s = val(props.src);
    untrack(() => void load(s));
  });
  async function load(s: ImageInput | Raster | null | undefined): Promise<void> {
    loadCtl?.abort();
    const ctl = (loadCtl = new AbortController());
    cache.clear();
    if (!s) { base.set(null); status.set("idle"); return; }
    const cap = props.maxSide ?? 2048;
    if (isRaster(s)) {
      natural = [s.width, s.height];
      const m = Math.max(s.width, s.height);
      base.set(m > cap ? resample(s, (s.width * cap) / m, (s.height * cap) / m) : s);
      status.set("idle");
      return;
    }
    status.set("loading");
    try {
      const img = await loadImage(s, { signal: ctl.signal });
      if (ctl.signal.aborted) return;
      natural = [img.width, img.height];
      base.set(rasterFrom(img.bitmap, { maxSide: cap }));
      status.set("idle");
    } catch (e) {
      if (ctl.signal.aborted) return;
      status.set("error");
      props.onError?.(e);
    }
  }
  owned(() => loadCtl?.abort());
  // the smaller raster while dragging (made on first use)
  const previewBase = computed(() => {
    const b = base();
    if (!b) return null;
    const p = props.previewSide ?? 1024, m = Math.max(b.width, b.height);
    return m > p ? resample(b, (b.width * p) / m, (b.height * p) / m) : b;
  });
  // the original layer: drawn once per source
  effect(() => { const b = base(); if (b) try { drawRaster(b, orig); } catch { /* no canvas (tests, very old browsers) */ } });

  // ------------------------------------------------------------------ RENDER: CPU prefix (cached) → GPU / 2D suffix
  let gen = 0, cpuCtl: AbortController | null = null, drawn = false, glImage: Raster | null = null;
  let shown: { pre: Raster; suffix: ImageOp[] } | null = null;
  let fading: Played | null = null;
  let queued = false;
  const schedule = (): void => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; void update(); }); };
  effect(() => { base(); opsNow(); dragging(); untrack(schedule); });
  owned(() => { gen++; cpuCtl?.abort(); fading?.cancel(); });

  async function update(): Promise<void> {
    const my = ++gen;
    const b = base.peek();
    if (!b) return;
    const list = [...untrack(opsNow)];
    if (list.some((o) => !defOf(o))) { await ensureOps(list).catch(() => {}); if (my !== gen) return; }
    if (mode === "css") { cssFilter.set(cssPreview(list)); return; }
    const drag = untrack(dragging);
    const src = drag ? previewBase.peek() ?? b : b;
    const { prefix, suffix } = splitOps(list);
    const key = (drag ? "p" : "f") + JSON.stringify(prefix);
    let pre = prefix.length ? cache.get(key) : src;
    if (!pre) {
      cpuCtl?.abort();
      const ctl = (cpuCtl = new AbortController());
      // a CSS filter stands in while the CPU works (null when an op has no CSS form: the last render stays)
      cssFilter.set(cssPreview(list));
      busy.set(true);
      const r = await renderAsync(src, prefix, { signal: ctl.signal, scale: src.width / natural[0], fullWidth: natural[0], fullHeight: natural[1], lutSize: props.lutSize });
      if (!r || my !== gen) return;
      remember(key, r);
      pre = r;
    }
    busy.set(false);
    const fade = drawn && !drag && !fading && (props.crossfade ?? 220) > 0 && !still(props.motion);
    draw(pre, suffix, fade, drag);
  }

  function draw(pre: Raster, suffix: ImageOp[], fade: boolean, preview: boolean): void {
    if (fade) fade = snapshot();
    let renderer: ImageViewRender["renderer"] = "canvas";
    try {
      if (useGl()) {
        if (pre !== glImage) { gl!.setImage(pre); glImage = pre; }
        gl!.setLut(suffix.length ? lutOf(suffix, props.lutSize) : null);
        gl!.draw();
        renderer = "webgl";
      } else drawRaster(suffix.length ? render(pre, suffix, { lutSize: props.lutSize }) : pre, front);
    } catch { /* no canvas: the state stays right, nothing is painted */ }
    shown = { pre, suffix };
    drawn = true;
    const [cw, ch] = drawnSize.peek();
    if (cw !== pre.width || ch !== pre.height) drawnSize.set([pre.width, pre.height]);
    if (!val(props.ratio)) setStyle(root, { "--m-iv-ratio": `${pre.width} / ${pre.height}` });
    if (fade) {
      const f = (fading = play(back, { opacity: [1, 0] }, { duration: props.crossfade ?? 220, easing: "out" }));
      void f.finished.then(() => { if (fading === f) fading = null; });
    }
    props.onRender?.({ width: pre.width, height: pre.height, renderer, preview });
  }
  /** Copy what is on screen onto the fade layer (false when there is nothing to copy). */
  function snapshot(): boolean {
    const x = ctx2d(back);
    if (!x || !front.width) return false;
    back.width = front.width; back.height = front.height;
    try { x.drawImage(front, 0, 0); } catch { return false; }
    setStyle(back, { opacity: "1" });
    return true;
  }

  // ------------------------------------------------------------------ the original: hold, \ key, split, side
  effect(() => setStyle(orig, { filter: holding() || compare() !== "hold" ? null : cssFilter() ?? null }));
  const showCss = (): boolean => mode === "css" || (busy() && cssFilter() != null);
  const hold = (on: boolean): void => { if (compare() === "hold" || !on) holding.set(on); };
  let press: [number, number] | null = null, pressTimer: ReturnType<typeof later> | undefined;
  const release = (): void => { press = null; clearTimeout(pressTimer); hold(false); };
  const chip = (text: () => string, cls: string): unknown => (props.badges === false ? null : h("span", { class: cx("m-iv-chip", cls), "aria-hidden": "true" }, h(Badge, {}, text)));
  const originalText = (): string => L().original ?? t`Original`, editedText = (): string => L().edited ?? t`Edited`;

  const stack = h("div", {
    class: "m-iv-stack", role: "img", "aria-busy": () => (busy() || status() === "loading" ? "true" : null),
    "aria-label": () => { const a = val(props.alt); return L().image != null ? `${L().image}${a ? `: ${a}` : ""}` : a || t`Image`; },
  }, front, back,
  () => (status() === "loading" ? h("span", { class: "m-iv-status" }, () => L().loading ?? t`Loading the image…`)
    : status() === "error" ? h("span", { class: "m-iv-status m-iv-error", role: "alert" }, () => L().error ?? t`The image could not be loaded.`) : null)) as HTMLElement;

  const root = h("div", {
    class: () => cx("m-iv", `m-iv-${compare()}`, `m-iv-fit-${val(props.fit) ?? "contain"}`, status() === "loading" && "is-loading",
      holding() && "is-original", showCss() && "is-css", still(props.motion) && "m-iv-still", val(props.class)),
    // zoomed: ZoomPan's view is the tab stop (the \ key bubbles up here)
    role: "group", tabindex: () => (compare() === "hold" && !zoomed() ? "0" : null),
    "aria-roledescription": () => L().role ?? t`image view`,
    "aria-label": () => val(props.alt) || L().image || t`Image`,
    "aria-describedby": () => (compare() === "hold" ? `${id}-hint` : null),
    onPointerDown: (e: PointerEvent) => {
      if (e.button !== 0) return;
      if (!zoomed()) { hold(true); return; }
      // a drag pans the zoomed view: only a long press that does not move shows the original
      if ((e.target as Element).closest?.(".m-zp-bar")) return;
      press = [e.clientX, e.clientY];
      clearTimeout(pressTimer);
      pressTimer = later(() => { if (press) hold(true); }, LONG_PRESS);
    },
    onPointerMove: (e: PointerEvent) => { if (press && Math.hypot(e.clientX - press[0], e.clientY - press[1]) > 6) { press = null; clearTimeout(pressTimer); } },
    onPointerUp: () => release(), onPointerCancel: () => release(), onPointerLeave: () => release(),
    onKeyDown: (e: KeyboardEvent) => { if (e.key === "\\" && compare() === "hold") { e.preventDefault(); hold(true); } },
    onKeyUp: (e: KeyboardEvent) => { if (e.key === "\\") hold(false); },
    onBlur: () => hold(false),
  },
  () => {
    const m = compare();
    if (m === "split") {
      return h(BeforeAfter, { before: orig, after: stack, beforeLabel: props.badges === false ? undefined : originalText(), afterLabel: props.badges === false ? undefined : editedText(), label: originalText(), hint: !still(props.motion) });
    }
    if (m === "side") {
      return h("div", { class: "m-iv-side" },
        h("div", { class: "m-iv-pane" }, orig, chip(originalText, "m-iv-chip-start")),
        h("div", { class: "m-iv-pane" }, stack, chip(editedText, "m-iv-chip-start")));
    }
    const z = zoomOpts();
    // COMPOSE ZoomPan: the edit and the original zoom together (one layer), so holding shows the same detail
    const body = z
      ? h(ZoomPan, { ...z, contentWidth: () => drawnSize()[0] || undefined, contentHeight: () => drawnSize()[1] || undefined, fit: () => val(props.fit), motion: () => val(props.motion), class: "m-iv-zoom" },
        h("div", { class: "m-iv-zoom-body" }, stack, orig))
      : [stack, orig];
    return [h("div", { class: cx("m-iv-pane", z && "m-iv-zoomed") }, body), m === "hold" ? chip(originalText, "m-iv-chip-hold") : null];
  },
  h("span", { id: `${id}-hint`, class: "m-sr-only" }, () => L().hint ?? (zoomed() ? t`Press the image without moving, or hold the \ key, to see the original.` : t`Hold the image, or hold the \ key, to see the original.`)),
  h("span", { class: "m-sr-only", "aria-live": "polite" }, () => (compare() === "hold" && drawn ? (holding() ? originalText() : "") : ""))) as HTMLElement;

  effect(() => { const r = val(props.ratio); if (r) setStyle(root, { "--m-iv-ratio": r }); });

  const api: ImageViewApi = {
    original: () => base.peek(),
    raster: () => (shown ? (shown.suffix.length ? render(shown.pre, shown.suffix, { lutSize: props.lutSize }) : shown.pre) : null),
    render: (full = true) => {
      const b = full ? base.peek() : previewBase.peek();
      return b ? render(b, untrack(opsNow), { scale: b.width / natural[0], fullWidth: natural[0], fullHeight: natural[1], lutSize: props.lutSize }) : null;
    },
    toBlob: async (o) => { const r = api.render(true); return r ? exportImage(r, o) : null; },
    beginDrag: () => dragSig.set(true),
    endDrag: () => dragSig.set(false),
    showOriginal: (on) => holding.set(on),
  };
  queueMicrotask(() => props.api?.(api));
  return root;
}
