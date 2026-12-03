// ZoomPan (march/photo): a view that zooms and pans its content (a photo, a canvas). Folder: src/components/photo/zoom-pan/.
//   <ZoomPan contentWidth={4000} contentHeight={3000} bind:zoom={$zoom}><Picture src={url} alt="" /></ZoomPan>
// Wheel (or Ctrl / ⌘ + wheel, trackpad pinch) zooms at the cursor, drag pans (space + drag, middle button, one finger),
// two fingers pinch, a double-click toggles fit / 100 %, keys + − 0 1 and arrows. Fit and 100 % glide on a spring of
// the motion engine; the content moves as one compositor transform. At 8× and more a pixel grid shows.
import "./zoom-pan.css";
import { signal, computed, effect, untrack, batch } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages, locale } from "../../../core/i18n.ts";
import { cx, uid, val, clamp, on, setStyle, debounce, type ClassProp, type Handler, type MaybeFn } from "../../../core/util.ts";
import { glyph } from "../../../ui/util.ts";
import { hasPart } from "../../../ui/parts.ts";
import { observeSize } from "../../../ui/observe.ts";
import { track as trackPointer, arrowStep } from "../../../behaviors/drag/index.ts";
import { track as follow } from "../../../motion/engine/value.ts";
import { still } from "../../../motion/engine/parts.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Toolbar } from "../../layout/stack/index.ts";
import { plus } from "../../../icons/glyphs/plus.ts";
import { minus } from "../../../icons/glyphs/minus.ts";
import { maximize } from "../../../icons/glyphs/maximize.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** The buttons of the zoom bar. */
export type ZoomControl = "out" | "percent" | "in" | "fit" | "actual";
/** What `api` receives. */
export interface ZoomPanApi {
  /** The zoom now (1 = 100 %). */
  zoom(): number;
  /** Zoom to `z`, around a point of the view (px from its top-left; default its centre). */
  zoomTo(z: number, at?: readonly [number, number], animate?: boolean): void;
  /** Fit the content in the view (it then follows the view's size). */
  fit(animate?: boolean): void;
  /** One content pixel on one screen pixel, centred. */
  actual(animate?: boolean): void;
  /** Move the content by px. */
  panBy(dx: number, dy: number): void;
}

export interface ZoomPanProps {
  /** The content: an image, a canvas, anything with a natural size. @tr İçerik: resim, tuval, doğal boyutu olan her şey. */
  children?: unknown;
  /** The content's natural width in px (default: read from the image / canvas inside). @tr İçeriğin doğal genişliği, px (varsayılan: içindeki resimden / tuvalden okunur). */
  contentWidth?: MaybeFn<number | undefined>;
  /** The content's natural height in px. @tr İçeriğin doğal yüksekliği, px. */
  contentHeight?: MaybeFn<number | undefined>;
  /** The zoom: 1 = 100 %; null / unset fits (`bind:zoom`). @tr Yakınlaştırma: 1 = %100; null / boş sığdırır (`bind:zoom`). */
  zoom?: MaybeFn<number | null | undefined>;
  /** Writes the zoom back (set by `bind:zoom`). @tr Yakınlaştırmayı geri yazar (`bind:zoom` bunu verir). */
  setZoom?: ((z: number) => void) | undefined;
  /** Smallest zoom (default half of the fit, at most 50 %). @tr En küçük yakınlaştırma (varsayılan sığdırmanın yarısı, en çok %50). */
  min?: MaybeFn<number | undefined>;
  /** Largest zoom (default 32). @tr En büyük yakınlaştırma (varsayılan 32). */
  max?: MaybeFn<number | undefined>;
  /** How "fit" fits: "contain" (default: all of it shows) or "cover" (it fills the view). @tr "Sığdır" nasıl sığdırır: "contain" (varsayılan: tamamı görünür) ya da "cover" (görünümü doldurur). */
  fit?: MaybeFn<"contain" | "cover" | undefined>;
  /** The zoom bar: true (default), false, or the buttons to keep: "out", "percent", "in", "fit", "actual". @tr Yakınlaştırma çubuğu: true (varsayılan), false ya da tutulacak düğmeler: "out", "percent", "in", "fit", "actual". */
  controls?: MaybeFn<boolean | readonly ZoomControl[] | undefined>;
  /** The plain wheel: "zoom" (default) or "scroll" (it pans; Ctrl / ⌘ + wheel zooms). @tr Düz tekerlek: "zoom" (varsayılan) ya da "scroll" (kaydırır; Ctrl / ⌘ + tekerlek yakınlaştırır). */
  wheel?: MaybeFn<"zoom" | "scroll" | undefined>;
  /** A plain drag pans (default true); false leaves the drag to the content (brushes): space + drag and the middle button still pan. @tr Düz sürükleme kaydırır (varsayılan true); false sürüklemeyi içeriğe bırakır (fırçalar): boşluk + sürükleme ve orta düğme yine kaydırır. */
  drag?: MaybeFn<boolean | undefined>;
  /** The pixel grid from 8× up (default true). @tr 8× ve üstünde piksel ızgarası (varsayılan true). */
  pixelGrid?: MaybeFn<boolean | undefined>;
  /** Called with the new zoom when it changes. @tr Yakınlaştırma değişince yeni değerle çağrılır. */
  onZoom?: Handler<[z: number]> | undefined;
  /** `false`: fit and 100 % jump instead of gliding (reduced motion does the same). @tr `false`: sığdırma ve %100 kaymak yerine atlar (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | undefined>;
  /** Receives the view's API: zoom(), zoomTo(), fit(), actual(), panBy(). @tr Görünümün API'sini alır: zoom(), zoomTo(), fit(), actual(), panBy(). */
  api?: ((api: ZoomPanApi) => void) | undefined;
  /** Own texts; each falls back to the built-in one. @tr Kendi metinleriniz; her biri yerleşik olana döner. */
  labels?: { view?: string; role?: string; hint?: string; zoomIn?: string; zoomOut?: string; fit?: string; actual?: string; bar?: string; zoom?: string } | undefined;
  /** Extra classes on the root element. @tr Kök öğeye eklenen ek sınıflar. */
  class?: ClassProp;
}

type View = [z: number, x: number, y: number];
const GRID_AT = 8;

/** `<ZoomPan bind:zoom={$zoom}><Picture src={url} alt="" /></ZoomPan>` */
export function ZoomPan(props: ZoomPanProps): Element {
  const id = uid("m-zp");
  const L = (): NonNullable<ZoomPanProps["labels"]> => props.labels ?? {};
  const size = signal<[number, number]>([0, 0]);       // the view
  const natural = signal<[number, number]>([0, 0]);    // the content as measured
  const content = computed((): [number, number] => {
    const w = val(props.contentWidth), hh = val(props.contentHeight), [nw, nh] = natural();
    return [w || nw, hh || nh];
  });
  const fitZoom = computed(() => {
    const [vw, vh] = size(), [cw, ch] = content();
    if (!vw || !vh || !cw || !ch) return 1;
    const sx = vw / cw, sy = vh / ch;
    return val(props.fit) === "cover" ? Math.max(sx, sy) : Math.min(sx, sy);
  });
  const minZ = (): number => val(props.min) ?? Math.min(fitZoom(), 1) * 0.5;
  const maxZ = (): number => Math.max(val(props.max) ?? 32, minZ());
  const quiet = (): boolean => still(props.motion);

  // STATE zoom, pan: the goal, and what is shown (a spring of the motion engine follows the goal)
  const goal = signal<View>([1, 0, 0]);
  const fitted = signal(true);
  const shown = follow(() => goal(), { spring: { stiffness: 240, damping: 28, precision: 0.001 } });

  /** Keep the content over the view: centred on an axis where it is smaller, else no gap at the edges. */
  const clampView = ([z, x, y]: View): View => {
    const [vw, vh] = untrack(size), [cw, ch] = untrack(content);
    const sw = cw * z, sh = ch * z;
    return [z, sw <= vw ? (vw - sw) / 2 : clamp(x, vw - sw, 0), sh <= vh ? (vh - sh) / 2 : clamp(y, vh - sh, 0)];
  };
  let lastEmit: number | null = null;
  const emit = (z: number): void => {
    if (z === lastEmit) return;
    lastEmit = z;
    props.setZoom?.(z);
    props.onZoom?.(z);
  };
  /** Apply a view; `animate`: glide there (fit / 100 % / buttons), else jump (drag, wheel, pinch). */
  const apply = (v: View, animate: boolean): void => {
    const next = clampView(v);
    goal.set(next);
    if (!animate || quiet()) shown.snap(next);
    emit(next[0]);
  };
  const center = (): [number, number] => { const [vw, vh] = untrack(size); return [vw / 2, vh / 2]; };
  const zoomTo = (z: number, at: readonly [number, number] = center(), animate = true): void => {
    const [z0, x0, y0] = untrack(goal);
    const nz = clamp(z, untrack(minZ), untrack(maxZ));
    const u = (at[0] - x0) / z0, v = (at[1] - y0) / z0;   // the content point under `at` stays there
    fitted.set(false);
    apply([nz, at[0] - u * nz, at[1] - v * nz], animate);
  };
  const fit = (animate = true): void => { fitted.set(true); apply([untrack(fitZoom), 0, 0], animate); };
  const actual = (animate = true): void => { const [vw, vh] = untrack(size), [cw, ch] = untrack(content); fitted.set(false); apply([1, (vw - cw) / 2, (vh - ch) / 2], animate); };
  const panBy = (dx: number, dy: number): void => { const [z, x, y] = untrack(goal); apply([z, x + dx, y + dy], false); };
  /** Double-click / the percent button: fit ↔ 100 % (2× when the fit is already 100 %). */
  const toggle = (at?: readonly [number, number]): void => {
    const z = untrack(goal)[0], f = untrack(fitZoom);
    if (untrack(fitted) || Math.abs(z - f) < 1e-3) zoomTo(Math.abs(f - 1) < 0.05 ? 2 : 1, at);
    else fit();
  };

  // the zoom prop: unset / null fits; a number zooms there (around the centre)
  effect(() => {
    const z = val(props.zoom);
    untrack(() => {
      if (z == null) { if (!fitted()) fit(); return; }
      if (Math.abs(z - goal()[0]) > 1e-6 && z !== lastEmit) zoomTo(z);
    });
  });
  // OBSERVE size (and the content's size): refit while fitted, else keep the content over the view
  effect(() => {
    size(); content(); fitZoom();
    untrack(() => { if (fitted()) fit(false); else apply(goal(), false); });
  });

  // DERIVE transform; RENDER layer (one compositor transform)
  const layer = h("div", { class: "m-zp-layer" }, props.children) as HTMLElement;
  effect(() => { const [cw, ch] = content(); setStyle(layer, { width: cw ? `${cw}px` : null, height: ch ? `${ch}px` : null }); });
  effect(() => {
    const [z, x, y] = shown();
    setStyle(layer, { transform: `translate(${x}px, ${y}px) scale(${z})`, "--m-zp-z": String(z) });
  });
  const gridOn = computed(() => val(props.pixelGrid) !== false && shown()[0] >= GRID_AT);
  const pixels = computed(() => shown()[0] >= 2);

  // the content's natural size: an image (on load), a canvas, else its box
  const measure = (): void => {
    const el = layer.firstElementChild as (HTMLElement & Partial<HTMLImageElement & HTMLCanvasElement & HTMLVideoElement>) | null;
    if (!el) return;
    const img = el.tagName === "IMG" ? el : el.querySelector?.("img");
    const w = (img as HTMLImageElement | null)?.naturalWidth || (el as HTMLVideoElement).videoWidth || (el.tagName === "CANVAS" ? el.width : 0) || el.offsetWidth || 0;
    const hh = (img as HTMLImageElement | null)?.naturalHeight || (el as HTMLVideoElement).videoHeight || (el.tagName === "CANVAS" ? el.height : 0) || el.offsetHeight || 0;
    if (w && hh && (w !== natural.peek()[0] || hh !== natural.peek()[1])) natural.set([w, hh]);
  };
  on(layer, "load", measure, true);
  on(layer, "loadedmetadata", measure, true);
  queueMicrotask(measure);

  // ARIA live zoom % (said once the zoom settles); FORMAT number (percent, the page's language)
  const pct = (z: number): string => { try { return new Intl.NumberFormat(locale(), { style: "percent", maximumFractionDigits: 0 }).format(z); } catch { return `${Math.round(z * 100)}%`; } };
  const said = signal("");
  const say = debounce((z: number) => said.set(t`Zoom ${pct(z)}`), 400);
  effect(() => { const z = goal()[0]; if (lastEmit != null) say(z); });

  // ------------------------------------------------------------------ input: wheel, drag, pinch, keys
  const space = signal(false), busy = signal(false);
  let viewport!: HTMLElement;
  const local = (e: { clientX: number; clientY: number }): [number, number] => { const r = viewport.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const onWheel = (e: WheelEvent): void => {
    const zoomWheel = val(props.wheel) !== "scroll" || e.ctrlKey || e.metaKey;
    if (zoomWheel) {
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
      zoomTo(untrack(goal)[0] * Math.exp((-(e.deltaY ?? 0) * unit) / (e.ctrlKey ? 100 : 300)), local(e), false);
      return;
    }
    const [z] = untrack(goal), [cw, ch] = untrack(content), [vw, vh] = untrack(size);
    if (cw * z <= vw && ch * z <= vh) return; // nothing to move: the page scrolls
    e.preventDefault();
    panBy(-(e.shiftKey ? e.deltaY : e.deltaX ?? 0), -(e.shiftKey ? 0 : e.deltaY ?? 0));
  };

  // DRAG pan / pinch: one drag session per pointer (the drag behavior); two pointers pinch
  const pointers = new Map<number, [number, number]>();
  let panFrom: { view: View; at: [number, number]; id: number } | null = null;
  let pinch: { d: number; view: View; u: number; v: number } | null = null;
  const pair = (): [[number, number], [number, number]] => { const [a, b] = [...pointers.values()]; return [a!, b!]; };
  const startPan = (pid: number): void => { const at = pointers.get(pid); panFrom = at ? { view: [...untrack(goal)] as View, at, id: pid } : null; };
  const startPinch = (): void => {
    const [a, b] = pair(), [z, x, y] = untrack(goal), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, view: [z, x, y], u: (mx - x) / z, v: (my - y) / z };
    panFrom = null;
  };

  viewport = h("div", {
    class: () => cx("m-zp-view", (space() || busy()) && "is-grab", busy() && "is-busy", gridOn() && "is-grid", pixels() && "is-pixels"),
    tabindex: "0", role: "group", "aria-roledescription": () => L().role ?? t`zoomable view`,
    "aria-label": () => L().view ?? t`Image view`, "aria-describedby": `${id}-hint`,
    onDblClick: (e: MouseEvent) => { if ((e.target as Element).closest?.(".m-zp-bar")) return; e.preventDefault(); toggle(local(e)); },
    onKeyDown: (e: KeyboardEvent) => {
      if (e.target !== viewport || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key, z = untrack(goal)[0];
      const act: Record<string, () => void> = {
        "+": () => zoomTo(z * 1.25), "=": () => zoomTo(z * 1.25), "-": () => zoomTo(z / 1.25), "_": () => zoomTo(z / 1.25),
        "0": () => fit(), "1": () => actual(), " ": () => space.set(true),
      };
      if (act[k]) { e.preventDefault(); act[k]!(); return; }
      const step = k.startsWith("Arrow") ? arrowStep(e) : null;
      if (step) { e.preventDefault(); panBy(-step.dx * 40, -step.dy * 40); }
    },
    onKeyUp: (e: KeyboardEvent) => { if (e.key === " ") space.set(false); },
    onFocusOut: () => space.set(false),
  }, layer, h("span", { class: "m-zp-grid", "aria-hidden": "true" })) as HTMLElement;
  // the grid sits over the content box (same transform, CSS variable for the line width)
  effect(() => {
    const grid = viewport.lastElementChild as HTMLElement, [z, x, y] = shown(), [cw, ch] = content();
    if (!gridOn()) return;
    setStyle(grid, { transform: `translate(${x}px, ${y}px) scale(${z})`, width: `${cw}px`, height: `${ch}px`, "--m-zp-z": String(z) });
  });
  on<WheelEvent>(viewport, "wheel", onWheel, { passive: false });
  trackPointer(viewport, {
    clamp: false, buttons: 1 | 2, // primary and middle (1 << button)
    onStart: (p) => {
      const e = p.event;
      if ((e.target as Element).closest?.(".m-zp-bar")) return false;
      const middle = e.pointerType === "mouse" && e.button === 1;
      if (!middle && !untrack(space) && val(props.drag) === false && e.pointerType === "mouse") return false;
      viewport.focus({ preventScroll: true });
      pointers.set(e.pointerId, [p.px, p.py]);
      busy.set(true);
      if (pointers.size === 2) startPinch(); else if (pointers.size === 1) startPan(e.pointerId);
    },
    onMove: (p) => {
      const pid = p.event.pointerId;
      if (!pointers.has(pid)) return;
      pointers.set(pid, [p.px, p.py]);
      if (pinch && pointers.size >= 2) {
        const [a, b] = pair(), d = Math.hypot(a[0] - b[0], a[1] - b[1]), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
        const nz = clamp(pinch.view[0] * (d / pinch.d), untrack(minZ), untrack(maxZ));
        fitted.set(false);
        apply([nz, mx - pinch.u * nz, my - pinch.v * nz], false);
        return;
      }
      if (panFrom && panFrom.id === pid) {
        const [z, x, y] = panFrom.view;
        fitted.set(false);
        apply([z, x + p.px - panFrom.at[0], y + p.py - panFrom.at[1]], false);
      }
    },
    onEnd: (p) => {
      pointers.delete(p.event.pointerId);
      if (pointers.size < 2) pinch = null;
      if (pointers.size === 1) startPan([...pointers.keys()][0]!);
      if (!pointers.size) { panFrom = null; busy.set(false); }
    },
  });
  observeSize(viewport, ({ width, height }) => { if (width !== size.peek()[0] || height !== size.peek()[1]) size.set([width, height]); });

  // ------------------------------------------------------------------ the zoom bar
  const has = (k: ZoomControl): boolean => hasPart(props.controls, k);
  const zoomNow = (): number => shown()[0];
  const bar = (): unknown => (!hasPart(props.controls) ? null : h(Toolbar, { class: "m-zp-bar", label: () => L().bar ?? t`Zoom` },
    has("out") && h(IconButton, { icon: glyph(minus), size: "sm", label: () => L().zoomOut ?? t`Zoom out`, disabled: () => goal()[0] <= minZ() + 1e-6, onClick: () => zoomTo(untrack(goal)[0] / 1.5) }),
    has("percent") && h(Button, { class: "m-zp-pct", size: "sm", variant: "ghost", "aria-label": () => `${L().zoom ?? t`Zoom`}: ${pct(goal()[0])}`, onClick: () => toggle() }, () => pct(zoomNow())),
    has("in") && h(IconButton, { icon: glyph(plus), size: "sm", label: () => L().zoomIn ?? t`Zoom in`, disabled: () => goal()[0] >= maxZ() - 1e-6, onClick: () => zoomTo(untrack(goal)[0] * 1.5) }),
    has("actual") && h(Button, { class: "m-zp-actual", size: "sm", variant: "ghost", pressed: () => !fitted() && Math.abs(goal()[0] - 1) < 1e-6, "aria-label": () => L().actual ?? t`Actual size`, onClick: () => actual() }, "1:1"),
    has("fit") && h(IconButton, { icon: glyph(maximize), size: "sm", label: () => L().fit ?? t`Fit`, pressed: () => fitted(), onClick: () => fit() })));

  const api: ZoomPanApi = { zoom: () => untrack(goal)[0], zoomTo: (z, at, animate = true) => zoomTo(z, at, animate), fit, actual, panBy };
  queueMicrotask(() => props.api?.(api));

  return h("div", { class: () => cx("m-zp", quiet() && "is-still", val(props.class)) },
    viewport,
    bar,
    h("p", { id: `${id}-hint`, class: "m-sr-only" }, () => L().hint ?? t`Wheel or + − zoom, drag or arrows move, 0 fits, 1 shows the actual size, double-click switches between them.`),
    h("span", { class: "m-sr-only", role: "status", "aria-live": "polite" }, said)) as Element;
}
