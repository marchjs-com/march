// Shared parts of the PhotoEditor panels: the "no document" state, colors, small canvases with a checkerboard,
// thumbnails sampled from the compositor (one row per thumbnail row, so a 4K layer costs a few hundred thousand
// pixels, not millions), a frame-paced render queue, debounce, a live value edit that coalesces into one undo step,
// and the compact "label · number · slider" field (scrubbing the label changes the value).
import "./panels.css";
import { untrack, onCleanup } from "../../../../core/reactive.ts";
import { h } from "../../../../dom/h.ts";
import { t, messages } from "../../../../core/i18n.ts";
import { setStyle } from "../../../../core/util.ts";
import { still } from "../../../../motion/engine/parts.ts";
import { nextFrame } from "../../../../motion/engine/clock.ts";
import { pointerDrag } from "../../../../behaviors/drag/drag.ts";
import { Empty } from "../../../feedback/empty/index.ts";
import { NumberInput } from "../../../forms/number-input/index.ts";
import { Slider } from "../../../forms/slider/index.ts";
import { Dropdown } from "../../../actions/menu/index.ts";
import { renderLayer, renderRegion, hasRaster, isContainer, type ImageDocument, type Layer, type Mask, type PathData, type RGBA, type Rect } from "../../../../image/doc/index.ts";
import { ICONS } from "../icons.ts";
import type { DocEntry, Editor } from "../editor.ts";
import tr from "./tr-panels.ts";

messages("tr", tr);

// ——— basics ———

export const hex = (c: readonly number[]): string => `#${[0, 1, 2].map((i) => Math.round(Math.max(0, Math.min(1, c[i] ?? 0)) * 255).toString(16).padStart(2, "0")).join("")}`;
export const fromHex = (s: string, a = 1): RGBA => { const n = parseInt(s.replace("#", "").slice(0, 6), 16) || 0; return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, a]; };
export const cssColor = (c: readonly number[]): string => `rgba(${Math.round((c[0] ?? 0) * 255)}, ${Math.round((c[1] ?? 0) * 255)}, ${Math.round((c[2] ?? 0) * 255)}, ${c[3] ?? 1})`;

/** Animations on: the editor's motion preference and the user's reduced-motion setting. */
export const moving = (ed: Editor): boolean => !still(() => !untrack(ed.prefs).motion);

/** Draw `fn(entry)` for the active document, or the empty state. */
export function forActive(ed: Editor, cls: string, label: string, fn: (e: DocEntry) => unknown): Element {
  return h("div", { class: `m-pe-panel ${cls}`, role: "region", "aria-label": label },
    () => { const e = ed.active(); return e ? untrack(() => fn(e)) : untrack(() => h(Empty, { size: "sm", title: t`No document open` })); });
}

/** Run `fn` at most once per `ms` after the last call (refreshing after changes, not animating). */
export function debounce(fn: () => void, ms: number): { (): void; cancel(): void } {
  let id: ReturnType<typeof setTimeout> | null = null;
  const run = (): void => { if (id != null) clearTimeout(id); id = setTimeout(() => { id = null; fn(); }, ms); };
  run.cancel = (): void => { if (id != null) clearTimeout(id); id = null; };
  return run;
}

// ——— canvases ———

export function canvasEl(w: number, hgt: number, cls: string): HTMLCanvasElement {
  const c = h("canvas", { class: cls, width: String(w), height: String(hgt), "aria-hidden": "true" }) as HTMLCanvasElement;
  return c;
}
export const ctx2d = (c: HTMLCanvasElement): CanvasRenderingContext2D | null => {
  try { return (c.getContext?.("2d") as CanvasRenderingContext2D | null) ?? null; } catch { return null; }
};

/** Fit (w, h) into a box of `max` keeping the aspect. */
export function fitSize(w: number, hgt: number, max: number): [number, number] {
  const k = Math.min(max / Math.max(1, w), max / Math.max(1, hgt));
  return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(hgt * k))];
}

/** Paint straight float RGBA onto a canvas over a checkerboard. */
export function paintPixels(c: HTMLCanvasElement, px: Float32Array, w: number, hgt: number, checker = true): void {
  const x = ctx2d(c);
  if (!x || typeof x.createImageData !== "function") return;
  c.width = w; c.height = hgt;
  const img = x.createImageData(w, hgt), d = img.data, cs = Math.max(2, Math.round(Math.min(w, hgt) / 8));
  for (let y = 0; y < hgt; y++) for (let i = 0; i < w; i++) {
    const p = (y * w + i) * 4, a = px[p + 3]!;
    const bg = checker ? ((((i / cs) | 0) + ((y / cs) | 0)) & 1 ? 0.8 : 1) : 0;
    d[p] = Math.round((px[p]! * a + bg * (1 - a)) * 255); d[p + 1] = Math.round((px[p + 1]! * a + bg * (1 - a)) * 255);
    d[p + 2] = Math.round((px[p + 2]! * a + bg * (1 - a)) * 255); d[p + 3] = checker ? 255 : Math.round(a * 255);
  }
  x.putImageData(img, 0, 0);
}

/**
 * Sample a document region down to tw × th straight RGBA: one rendered row per thumbnail row, averaged across.
 * `render` draws one row (straight or premultiplied, said by `premul`).
 */
export function sampleRows(r: Rect, tw: number, th: number, render: (row: Rect) => Float32Array, premul: boolean): Float32Array {
  const out = new Float32Array(tw * th * 4);
  for (let ty = 0; ty < th; ty++) {
    const sy = r.y + Math.min(r.h - 1, Math.floor(((ty + 0.5) * r.h) / th));
    const row = render({ x: r.x, y: sy, w: r.w, h: 1 });
    for (let tx = 0; tx < tw; tx++) {
      const x0 = Math.floor((tx * r.w) / tw), x1 = Math.max(x0 + 1, Math.floor(((tx + 1) * r.w) / tw));
      let R = 0, G = 0, B = 0, A = 0;
      for (let x = x0; x < x1; x++) {
        const i = x * 4, a = row[i + 3]!;
        if (premul) { R += row[i]!; G += row[i + 1]!; B += row[i + 2]!; } else { R += row[i]! * a; G += row[i + 1]! * a; B += row[i + 2]! * a; }
        A += a;
      }
      const o = (ty * tw + tx) * 4;
      if (A > 0) { out[o] = R / A; out[o + 1] = G / A; out[o + 2] = B / A; }
      out[o + 3] = A / (x1 - x0);
    }
  }
  return out;
}

/** The document composite at thumbnail size (straight RGBA). */
export const compositeThumb = (doc: ImageDocument, tw: number, th: number, r: Rect = doc.bounds): Float32Array =>
  sampleRows(r, tw, th, (row) => renderRegion(doc, row), true);

/** One layer alone at thumbnail size (straight RGBA), masks off: the layer's own pixels. */
export const layerThumb = (doc: ImageDocument, l: Layer, tw: number, th: number): Float32Array =>
  sampleRows(doc.bounds, tw, th, (row) => renderLayer(doc, l, row, false), false);

/** What a layer's thumbnail depends on: pixel versions, paints, children. */
export function layerSig(l: Layer): string {
  let s = `${l.kind}:${hasRaster(l) ? l.raster.version : ""}`;
  if (l.kind === "fill") s += JSON.stringify(l.paint, (_k, v: unknown) => (ArrayBuffer.isView(v) ? (v as Float32Array).length : v));
  if (isContainer(l)) s += `[${l.children.map(layerSig).join(",")}]`;
  return s;
}

// ——— a frame-paced queue for thumbnails (a few ms of work per frame, never a long task) ———

const queue: { key: unknown; run: () => void }[] = [];
let pumping = false;
const pump = (): void => {
  const t0 = performance.now();
  while (queue.length && performance.now() - t0 < 6) queue.shift()!.run();
  if (queue.length) nextFrame(pump); else pumping = false;
};
/** Run `fn` on a coming frame (replacing an earlier request with the same key). */
export function later(key: unknown, fn: () => void): void {
  const i = queue.findIndex((q) => q.key === key);
  if (i >= 0) queue.splice(i, 1);
  queue.push({ key, run: fn });
  if (!pumping) { pumping = true; nextFrame(pump); }
}
/** Run now what is queued (tests). */
export function flushLater(): void { while (queue.length) queue.shift()!.run(); }

const timers = new Map<unknown, ReturnType<typeof setTimeout>>();
/** Like later(), after `ms` of quiet (thumbnails while a stroke is drawn). */
export function soon(key: unknown, fn: () => void, ms = 120): void {
  const old = timers.get(key);
  if (old != null) clearTimeout(old);
  timers.set(key, setTimeout(() => { timers.delete(key); later(key, fn); }, ms));
}

/** A mask (0–255, document size) as gray straight RGBA at thumbnail size. */
export function maskThumb(m: Mask, tw: number, th: number, invert = false): Float32Array {
  const out = new Float32Array(tw * th * 4);
  for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) {
    let v = m.get(Math.floor(((x + 0.5) * m.width) / tw), Math.floor(((y + 0.5) * m.height) / th)) / 255;
    if (invert) v = 1 - v;
    const o = (y * tw + x) * 4;
    out[o] = out[o + 1] = out[o + 2] = v; out[o + 3] = 1;
  }
  return out;
}

/** Trace a path into a 2D context (document units times `k`). */
export function tracePath(x: CanvasRenderingContext2D, p: PathData, k: number): void {
  x.beginPath();
  for (const sp of p.subpaths) {
    const a = sp.anchors;
    if (!a.length) continue;
    x.moveTo(a[0]!.x * k, a[0]!.y * k);
    const n = sp.closed ? a.length : a.length - 1;
    for (let i = 0; i < n; i++) {
      const p0 = a[i]!, p1 = a[(i + 1) % a.length]!;
      x.bezierCurveTo(p0.ox * k, p0.oy * k, p1.ix * k, p1.iy * k, p1.x * k, p1.y * k);
    }
    if (sp.closed) x.closePath();
  }
}

/** Draw a path thumbnail: the shape in light on a dark field (vector masks), or a line drawing (Paths panel). */
export function paintPath(c: HTMLCanvasElement, p: PathData, dw: number, dh: number, tw: number, th: number, how: "mask" | "line"): void {
  const x = ctx2d(c);
  if (!x) return;
  c.width = tw; c.height = th;
  const k = tw / dw;
  x.fillStyle = how === "mask" ? "#6b6b6b" : "#ffffff";
  x.fillRect(0, 0, tw, th);
  void dh;
  tracePath(x, p, k);
  if (how === "mask") { x.fillStyle = "#ffffff"; x.fill(p.fillRule ?? "nonzero"); }
  else { x.strokeStyle = "#1d1d1f"; x.lineWidth = 1; x.stroke(); }
}

// ——— a value edit that is one undo step however long the drag ———

/**
 * `live(fn)` applies a change inside an open history step (opened on the first call) and redraws; `done()` closes it.
 * A change outside a drag: `once(label, fn)`.
 */
export function liveEdit(ed: Editor, label: string): { live(fn: (d: ImageDocument) => void): void; done(): void; once(fn: (d: ImageDocument) => void): void } {
  let open: ImageDocument | null = null;
  const api = {
    live(fn: (d: ImageDocument) => void): void {
      const d = ed.doc;
      if (!d) return;
      if (!open) { d.begin(label); open = d; }
      fn(d);
      d.invalidate(null, true, true);
    },
    done(): void { if (open) { const d = open; open = null; d.commit(); } },
    once(fn: (d: ImageDocument) => void): void { api.done(); ed.change(label, fn); },
  };
  onCleanup(() => api.done());
  return api;
}

export interface ScrubOpts {
  label: string;
  /** Undo step label. */
  step: string;
  get: () => number;
  set: (d: ImageDocument, v: number) => void;
  min: number;
  max: number;
  step_?: number | undefined;
  suffix?: string | undefined;
  /** Shown and typed scale (100 for percentages of 0–1 values). */
  scale?: number | undefined;
  disabled?: (() => boolean) | undefined;
  cls?: string | undefined;
}

/** Label (drag it sideways to scrub) · number field · slider popover. Every drag is one undo step. */
export function scrubField(ed: Editor, o: ScrubOpts): Element {
  const k = o.scale ?? 1, edit = liveEdit(ed, o.step);
  const clampV = (v: number): number => Math.max(o.min, Math.min(o.max, v));
  const label = h("span", {
    class: "m-pe-scrub", "aria-hidden": "true",
    onPointerdown: (e: PointerEvent) => {
      if (o.disabled?.()) return;
      const v0 = o.get();
      pointerDrag(e, {
        threshold: 2,
        onMove: (p) => edit.live((d) => o.set(d, clampV(Math.round((v0 + (p.dx * (o.max - o.min)) / 200) * 1000) / 1000))),
        onEnd: () => edit.done(),
      });
    },
  }, o.label);
  const num = h(NumberInput, {
    size: "sm", class: "m-pe-num", "aria-label": o.label, min: o.min * k, max: o.max * k, step: (o.step_ ?? 0.01) * k, suffix: o.suffix,
    get disabled() { return !!o.disabled?.(); },
    get value() { return Math.round(o.get() * k * 10) / 10; },
    setValue: (v: number | null) => { if (v != null) edit.once((d) => o.set(d, clampV(v / k))); },
  });
  const slide = h(Dropdown, {
    icon: ICONS.adjust, size: "sm", variant: "ghost", label: t`${o.label}: slider`, placement: "bottom-end", panelClass: "m-pe-slider-pop",
    disabled: () => !!o.disabled?.(),
    children: () => h(Slider, {
      "aria-label": o.label, min: o.min * k, max: o.max * k, step: (o.step_ ?? 0.01) * k,
      get value() { return o.get() * k; },
      setValue: (v: number) => edit.live((d) => o.set(d, clampV(v / k))),
      onCommit: () => edit.done(),
    }),
  });
  return h("span", { class: `m-pe-scrubfield ${o.cls ?? ""}` }, label, num, slide);
}

/** Small colored dot / chip as an element (style through the CSSOM). */
export function chip(color: string, cls = "m-pe-chip"): HTMLElement {
  const el = h("span", { class: cls, "aria-hidden": "true" }) as HTMLElement;
  setStyle(el, { "--m-pe-chip": color });
  return el;
}
