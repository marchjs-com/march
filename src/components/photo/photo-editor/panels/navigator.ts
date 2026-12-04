// The Navigator panel: a thumbnail of the composite with the view's rectangle on it. Drag (or click) on the thumbnail
// to pan; arrow keys on it pan by a tenth (Shift: a half); the zoom field, the zoom slider (logarithmic) and the
// buttons zoom about the view's center. The view is the document's own view state (entry.view); the canvas follows.
import { signal, effect, untrack } from "../../../../core/reactive.ts";
import { h } from "../../../../dom/h.ts";
import { t } from "../../../../core/i18n.ts";
import { setStyle } from "../../../../core/util.ts";
import { pointerDrag } from "../../../../behaviors/drag/drag.ts";
import { IconButton } from "../../../actions/icon-button/index.ts";
import { NumberInput } from "../../../forms/number-input/index.ts";
import { Slider } from "../../../forms/slider/index.ts";
import { visibleDocRect, centerOn, zoomAt, stepZoom, MIN_ZOOM, MAX_ZOOM } from "../../../../image/doc/tools/view.ts";
import type { Rect } from "../../../../image/doc/index.ts";
import { ICONS } from "../icons.ts";
import type { DocEntry, Editor, ViewState } from "../editor.ts";
import { forActive, compositeThumb, paintPixels, fitSize, soon, canvasEl } from "./common.ts";

/** The view port size in CSS px (the canvas when one is showing; a default otherwise). */
export function viewportOf(ed: Editor): [number, number] {
  const m = (ed.shared.canvas as { math?: () => { w: number; h: number } } | undefined)?.math?.();
  return m && m.w > 0 ? [m.w, m.h] : [800, 600];
}
/** The part of the document the view shows (clipped to the document). */
export function viewRect(v: ViewState, vw: number, vh: number, dw: number, dh: number): Rect {
  const r = visibleDocRect(v, vw, vh);
  const x0 = Math.max(0, r.x), y0 = Math.max(0, r.y), x1 = Math.min(dw, r.x + r.w), y1 = Math.min(dh, r.y + r.h);
  return { x: x0, y: y0, w: Math.max(0, x1 - x0), h: Math.max(0, y1 - y0) };
}
/** Center the view on a document point. */
export function panTo(ed: Editor, e: DocEntry, x: number, y: number): void {
  const [vw, vh] = viewportOf(ed);
  const v = untrack(e.view);
  e.view.set({ ...v, ...centerOn(v, Math.max(0, Math.min(e.doc.width, x)), Math.max(0, Math.min(e.doc.height, y)), vw, vh) });
}
/** Zoom about the view's center. */
export function zoomTo(ed: Editor, e: DocEntry, z: number): void {
  const [vw, vh] = viewportOf(ed);
  const v = untrack(e.view);
  e.view.set({ ...v, ...zoomAt(v, Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, z)), vw / 2, vh / 2) });
}

const LOG_MIN = Math.log(MIN_ZOOM), LOG_MAX = Math.log(MAX_ZOOM);

export default function NavigatorPanel(ed: Editor): Element {
  return forActive(ed, "m-pe-navigator", t`Navigator`, (e) => navigatorOf(ed, e));
}

function navigatorOf(ed: Editor, e: DocEntry): unknown {
  const doc = e.doc;
  const size = signal(fitSize(doc.width, doc.height, 220));
  const cv = canvasEl(size.peek()[0], size.peek()[1], "m-pe-navimg");
  effect(() => {
    e.rev();
    soon(cv, () => { const [tw, th] = fitSize(doc.width, doc.height, 220); size.set([tw, th]); paintPixels(cv, compositeThumb(doc, tw, th), tw, th); }, 200);
  });
  const rect = (): Rect => { e.srev(); const [vw, vh] = viewportOf(ed); return viewRect(e.view(), vw, vh, doc.width, doc.height); };
  const box = h("div", { class: "m-pe-navbox", "aria-hidden": "true" }) as HTMLElement;
  effect(() => {
    const r = rect(), W = doc.width || 1, H = doc.height || 1;
    setStyle(box, { "inset-inline-start": `${(r.x / W) * 100}%`, "inset-block-start": `${(r.y / H) * 100}%`, "inline-size": `${(r.w / W) * 100}%`, "block-size": `${(r.h / H) * 100}%` });
  });
  const zoomPct = (): number => Math.round(e.view().zoom * 1000) / 10;

  const toDoc = (el: HTMLElement, cx: number, cy: number): [number, number] => {
    const b = el.getBoundingClientRect();
    return [((cx - b.left) / Math.max(1, b.width)) * doc.width, ((cy - b.top) / Math.max(1, b.height)) * doc.height];
  };
  const stage: HTMLElement = h("div", {
    class: "m-pe-navstage", role: "slider", tabindex: "0", "aria-label": t`View position`,
    "aria-valuetext": () => { const r = rect(); return t`Showing ${Math.round(r.x)}, ${Math.round(r.y)} to ${Math.round(r.x + r.w)}, ${Math.round(r.y + r.h)}`; },
    onPointerdown: (ev: PointerEvent) => {
      if (ev.button !== 0) return;
      const [x, y] = toDoc(stage, ev.clientX, ev.clientY);
      panTo(ed, e, x, y);
      pointerDrag(ev, { threshold: 0, onMove: (p) => { const [mx, my] = toDoc(stage, p.clientX, p.clientY); panTo(ed, e, mx, my); } });
    },
    onKeydown: (ev: KeyboardEvent) => {
      const r = rect(), k = ev.shiftKey ? 0.5 : 0.1;
      const d: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      const m = d[ev.key];
      if (m) { panTo(ed, e, r.x + r.w / 2 + m[0] * Math.max(1, r.w) * k, r.y + r.h / 2 + m[1] * Math.max(1, r.h) * k); ev.preventDefault(); return; }
      if (ev.key === "+" || ev.key === "=") { zoomTo(ed, e, stepZoom(untrack(e.view).zoom, 1)); ev.preventDefault(); }
      else if (ev.key === "-") { zoomTo(ed, e, stepZoom(untrack(e.view).zoom, -1)); ev.preventDefault(); }
    },
  }, cv, box) as HTMLElement;
  effect(() => { const [w, hh] = size(); setStyle(stage, { "aspect-ratio": `${w} / ${hh}` }); });

  const announceZoom = (): void => ed.announce(t`Zoom ${zoomPct()} %`);
  return [
    h("div", { class: "m-pe-navwrap" }, stage),
    h("div", { class: "m-pe-navzoom", role: "group", "aria-label": t`Zoom` },
      h(NumberInput, {
        size: "sm", class: "m-pe-num", "aria-label": t`Zoom`, min: MIN_ZOOM * 100, max: MAX_ZOOM * 100, step: 1, suffix: "%",
        get value() { return zoomPct(); }, setValue: (v: number | null) => { if (v != null) { zoomTo(ed, e, v / 100); announceZoom(); } },
      }),
      h(IconButton, { icon: ICONS.zoomOut, size: "sm", variant: "ghost", label: t`Zoom out`, onClick: () => { zoomTo(ed, e, stepZoom(untrack(e.view).zoom, -1)); announceZoom(); } }),
      h(Slider, {
        class: "m-pe-navslider", "aria-label": t`Zoom`, min: 0, max: 1000, step: 1, showValue: false,
        valueText: () => `${zoomPct()} %`,
        get value() { return Math.round(((Math.log(e.view().zoom) - LOG_MIN) / (LOG_MAX - LOG_MIN)) * 1000); },
        setValue: (v: number) => zoomTo(ed, e, Math.exp(LOG_MIN + (v / 1000) * (LOG_MAX - LOG_MIN))),
        onCommit: announceZoom,
      }),
      h(IconButton, { icon: ICONS.zoomIn, size: "sm", variant: "ghost", label: t`Zoom in`, onClick: () => { zoomTo(ed, e, stepZoom(untrack(e.view).zoom, 1)); announceZoom(); } }),
    ),
  ];
}
