// Shared parts of the creative panels (Color, Swatches, Gradients, Patterns, Brushes, Character, Paragraph, Glyphs,
// Actions): color text helpers, per-editor panel state kept in ed.shared, roving focus over tile grids, file save /
// load, the motion switch, and the panels' own icons (drawn here on March's 24-px grid).
import "./creative.css";
import { signal, untrack, type Signal } from "../../../../core/reactive.ts";
import { messages, t } from "../../../../core/i18n.ts";
import { h } from "../../../../dom/h.ts";
import { TextInput } from "../../../forms/text-input/index.ts";
import { IconButton } from "../../../actions/icon-button/index.ts";
import { NumberInput } from "../../../forms/number-input/index.ts";
import { Slider } from "../../../forms/slider/index.ts";
import { roving } from "../../../../ui/focus.ts";
import { still } from "../../../../motion/engine/parts.ts";
import { play } from "../../../../motion/play.ts";
import { nextFrame } from "../../../../motion/engine/clock.ts";
import { defineIcon, svgIcon, type IconDef } from "../../../../icons/svg.ts";
import { allTools } from "../../../../image/doc/tools/tool.ts";
import { textLength } from "../../../../image/doc/text/styles.ts";
import type { ImageDocument, RGBA, TextData, TextLayer } from "../../../../image/doc/index.ts";
import type { Editor } from "../editor.ts";
import tr from "./tr-creative.ts";
import { clamp } from "../../../../core/util.ts";

messages("tr", tr);

const h2 = (v: number): string => Math.round(clamp(v, 0, 1) * 255).toString(16).padStart(2, "0");
/** "#rrggbb" of an RGBA (0–1). */
export const hexOf = (c: ArrayLike<number>): string => `#${h2(c[0]!)}${h2(c[1]!)}${h2(c[2]!)}`;
/** RGBA of "#rgb" / "#rrggbb" (null when it is not one). */
export function parseHexColor(s: string, a = 1): RGBA | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(s.trim());
  if (!m) return null;
  const x = m[1]!.length === 3 ? m[1]!.split("").map((d) => d + d).join("") : m[1]!;
  const n = parseInt(x, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, a];
}
/** CSS color text of an RGBA. */
export const cssOf = (c: ArrayLike<number>): string => `rgb(${Math.round(c[0]! * 255)} ${Math.round(c[1]! * 255)} ${Math.round(c[2]! * 255)} / ${Math.round((c[3] ?? 1) * 1000) / 1000})`;
export const sameColor = (a: ArrayLike<number>, b: ArrayLike<number>): boolean => Math.abs(a[0]! - b[0]!) < 1 / 512 && Math.abs(a[1]! - b[1]!) < 1 / 512 && Math.abs(a[2]! - b[2]!) < 1 / 512;

/** A signal kept per editor in ed.shared (panels close and reopen; their state stays). */
export function kept<T>(ed: Editor, key: string, init: () => T): Signal<T> {
  const k = `creative.${key}`;
  let s = ed.shared[k] as Signal<T> | undefined;
  if (!s) ed.shared[k] = s = signal<T>(init(), { equals: false });
  return s;
}

/** Interface motion is on (the editor pref and reduced motion). */
export const moving = (ed: Editor): boolean => !still(() => untrack(ed.prefs).motion);
/** A small "pop" on the motion engine (a picked tile, an added item). */
export function pop(ed: Editor, el: Element | null | undefined): void {
  if (el && moving(ed)) play(el, { transform: ["scale(0.86)", "scale(1)"] }, { duration: 220, easing: "spring" });
}

/** Arrow keys / Home / End among the tiles of a grid (one tab stop: tabindex 0 on the current tile). */
export function gridKeys(e: KeyboardEvent, root: Element | null | undefined, selector: string, columns = 0): void {
  if (!root) return;
  const items = Array.from(root.querySelectorAll<HTMLElement>(selector));
  if (!items.length) return;
  const i = items.indexOf(e.target as HTMLElement);
  if (columns > 1 && i >= 0 && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
    const j = i + (e.key === "ArrowDown" ? columns : -columns);
    if (j >= 0 && j < items.length) { e.preventDefault(); focusTile(items, items[j]!); }
    return;
  }
  const next = roving(e, items, { horizontal: columns !== 1 });
  if (next) { e.preventDefault(); focusTile(items, next); }
}
function focusTile(items: HTMLElement[], el: HTMLElement): void {
  for (const x of items) x.setAttribute("tabindex", x === el ? "0" : "-1");
  el.focus();
}
/** Columns of a CSS grid as laid out (1 when unknown, e.g. in tests). */
export function columnsOf(grid: Element | null | undefined): number {
  const cs = grid && (globalThis.getComputedStyle?.(grid)?.gridTemplateColumns ?? "");
  return cs ? Math.max(1, cs.split(" ").filter(Boolean).length) : 1;
}

/** Give a file to the user (a Blob through a temporary link; CSP safe). */
export function saveFile(name: string, text: string, type = "application/json"): void {
  const u = globalThis.URL?.createObjectURL?.(new Blob([text], { type }));
  if (!u || !globalThis.document) return;
  const a = globalThis.document.createElement("a");
  a.href = u; a.download = name; a.rel = "noopener";
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 1000);
}
/** Text of a picked file. */
export const readText = (f: File): Promise<string> => (typeof f.text === "function" ? f.text() : Promise.resolve(""));

/** A short id. */
export const shortId = (p: string): string => `${p}${Math.random().toString(36).slice(2, 9)}`;

/** The panels' own icons. */
export const CICONS = {
  plus: defineIcon("pe-c-plus", ["M12 5v14", "M5 12h14"]),
  folderPlus: defineIcon("pe-c-folder-plus", ["M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z", "M12 10v6", "M9 13h6"]),
  grid: defineIcon("pe-c-grid", ["b:4,4,7,7,1", "b:13,4,7,7,1", "b:4,13,7,7,1", "b:13,13,7,7,1"]),
  list: defineIcon("pe-c-list", ["M9 6h11", "M9 12h11", "M9 18h11", "o:5,6,1", "o:5,12,1", "o:5,18,1"]),
  big: defineIcon("pe-c-big", ["b:4,4,16,16,2"]),
  small: defineIcon("pe-c-small", ["b:8,8,8,8,1"]),
  record: defineIcon("pe-c-record", ["o:12,12,6"]),
  play: defineIcon("pe-c-play", ["M8 5v14l11-7z"]),
  stop: defineIcon("pe-c-stop", ["b:6,6,12,12,1"]),
  download: defineIcon("pe-c-download", ["M12 4v11", "M7 10l5 5 5-5", "M5 20h14"]),
  upload: defineIcon("pe-c-upload", ["M12 20V9", "M7 14l5-5 5 5", "M5 4h14"]),
  edit: defineIcon("pe-c-edit", ["M4 20h4L19 9l-4-4L4 16z", "M13 7l4 4"]),
  wheel: defineIcon("pe-c-wheel", ["o:12,12,8", "o:12,12,3.5"]),
  sliders: defineIcon("pe-c-sliders", ["M4 7h10", "M18 7h2", "o:16,7,2", "M4 17h4", "M12 17h8", "o:10,17,2"]),
  warn: defineIcon("pe-c-warn", ["M12 4l9 16H3z", "M12 10v4", "M12 17h.01"]),
  buttons: defineIcon("pe-c-buttons", ["b:3,5,18,5,2", "b:3,14,18,5,2"]),
  check: defineIcon("pe-c-check", ["M5 12l5 5 9-10"]),
  dialog: defineIcon("pe-c-dialog", ["b:4,5,16,14,2", "M4 9h16"]),
  rename: defineIcon("pe-c-rename", ["M4 7h10", "M4 12h7", "M4 17h5", "M14 18l1-4 5-5 3 3-5 5z"]),
  reset: defineIcon("pe-c-reset", ["M4 12a8 8 0 1 0 2.5-5.8", "M4 4v4h4"]),
  // gradient types
  gLinear: defineIcon("pe-c-g-linear", ["b:4,4,16,16,2", "M8 4v16", "M12 4v16", "M16 4v16"]),
  gRadial: defineIcon("pe-c-g-radial", ["b:4,4,16,16,2", "o:12,12,2", "o:12,12,5"]),
  gAngle: defineIcon("pe-c-g-angle", ["b:4,4,16,16,2", "M12 12V4", "M12 12l6 6", "M12 12H4"]),
  gReflected: defineIcon("pe-c-g-reflected", ["b:4,4,16,16,2", "M12 4v16", "M8 4v16", "M16 4v16"]),
  gDiamond: defineIcon("pe-c-g-diamond", ["b:4,4,16,16,2", "M12 7l5 5-5 5-5-5z"]),
  // character / paragraph
  bold: defineIcon("pe-c-bold", ["M7 5h6a3.5 3.5 0 0 1 0 7H7z", "M7 12h7a3.5 3.5 0 0 1 0 7H7z"]),
  italic: defineIcon("pe-c-italic", ["M10 5h8", "M6 19h8", "M14 5l-4 14"]),
  underline: defineIcon("pe-c-underline", ["M7 4v7a5 5 0 0 0 10 0V4", "M5 20h14"]),
  strike: defineIcon("pe-c-strike", ["M4 12h16", "M16 7a4 3 0 0 0-8 0c0 4 8 2 8 6a4 3 0 0 1-8 1"]),
  caps: defineIcon("pe-c-caps", ["M3 19L8 5l5 14", "M5 14h6", "M14 19l3.5-10L21 19", "M15.5 15h4"]),
  smallCaps: defineIcon("pe-c-small-caps", ["M4 19L8 8l4 11", "M5.5 15h5", "M14 19l3-8 3 8", "M15 16.5h4"]),
  sup: defineIcon("pe-c-sup", ["M4 8l8 11", "M12 8l-8 11", "M16 4h4l-4 5h4"]),
  sub: defineIcon("pe-c-sub", ["M4 5l8 11", "M12 5l-8 11", "M16 15h4l-4 5h4"]),
  alignLeft: defineIcon("pe-c-align-left", ["M4 6h16", "M4 10h10", "M4 14h16", "M4 18h10"]),
  alignCenter: defineIcon("pe-c-align-center", ["M4 6h16", "M7 10h10", "M4 14h16", "M7 18h10"]),
  alignRight: defineIcon("pe-c-align-right", ["M4 6h16", "M10 10h10", "M4 14h16", "M10 18h10"]),
  justifyLeft: defineIcon("pe-c-justify-left", ["M4 6h16", "M4 10h16", "M4 14h16", "M4 18h9"]),
  justifyCenter: defineIcon("pe-c-justify-center", ["M4 6h16", "M4 10h16", "M4 14h16", "M7.5 18h9"]),
  justifyRight: defineIcon("pe-c-justify-right", ["M4 6h16", "M4 10h16", "M4 14h16", "M11 18h9"]),
  justifyAll: defineIcon("pe-c-justify-all", ["M4 6h16", "M4 10h16", "M4 14h16", "M4 18h16"]),
  indentStart: defineIcon("pe-c-indent-start", ["M10 6h10", "M10 10h10", "M10 14h10", "M4 18h16", "M4 8l3 2-3 2z"]),
  indentEnd: defineIcon("pe-c-indent-end", ["M4 6h10", "M4 10h10", "M4 14h10", "M4 18h16", "M20 8l-3 2 3 2z"]),
  indentFirst: defineIcon("pe-c-indent-first", ["M10 6h10", "M4 10h16", "M4 14h16", "M4 18h16"]),
  spaceBefore: defineIcon("pe-c-space-before", ["M4 12h16", "M4 16h16", "M4 20h16", "M12 3v5", "M10 6l2 2 2-2"]),
  spaceAfter: defineIcon("pe-c-space-after", ["M4 4h16", "M4 8h16", "M4 12h16", "M12 21v-5", "M10 18l2-2 2 2"]),
  // patterns, brushes, glyphs
  pattern: defineIcon("pe-c-pattern", ["b:4,4,16,16,2", "o:9,9,1.5", "o:15,9,1.5", "o:9,15,1.5", "o:15,15,1.5"]),
  selection: defineIcon("pe-c-selection", ["M4 8V4h4", "M16 4h4v4", "M20 16v4h-4", "M8 20H4v-4", "M11 4h2", "M11 20h2", "M4 11v2", "M20 11v2"]),
  brush: defineIcon("pe-c-brush", ["M14 4l6 6-8 8-6-6z", "M6 12l-2 6 6-2"]),
  search: defineIcon("pe-c-search", ["o:11,11,6", "M16 16l4 4"]),
};

// ——— canvases ———

/** A 2D context, or null (no canvas in tests / workers). */
export const ctxOf = (c: HTMLCanvasElement): CanvasRenderingContext2D | null => {
  try { return (c.getContext?.("2d") as CanvasRenderingContext2D | null) ?? null; } catch { return null; }
};

/**
 * Paint straight float RGBA (w × h) onto a canvas, over a light checkerboard when `checker`. `tint` (0–255 RGB)
 * replaces the color with one ink (brush previews: alpha only, drawn in the panel's text color).
 */
export function paintCanvas(c: HTMLCanvasElement, px: Float32Array, w: number, hh: number, checker = true, tint: [number, number, number] | null = null): void {
  const x = ctxOf(c);
  if (!x || typeof x.createImageData !== "function") return;
  if (c.width !== w) c.width = w;
  if (c.height !== hh) c.height = hh;
  const img = x.createImageData(w, hh), d = img.data, cs = Math.max(2, Math.round(Math.min(w, hh) / 6));
  for (let y = 0; y < hh; y++) for (let i = 0; i < w; i++) {
    const p = (y * w + i) * 4, a = px[p + 3]!;
    if (tint) { d[p] = tint[0]; d[p + 1] = tint[1]; d[p + 2] = tint[2]; d[p + 3] = Math.round(a * 255); continue; }
    const bg = checker ? ((((i / cs) | 0) + ((y / cs) | 0)) & 1 ? 0.82 : 1) : 0;
    d[p] = Math.round((px[p]! * a + bg * (1 - a)) * 255);
    d[p + 1] = Math.round((px[p + 1]! * a + bg * (1 - a)) * 255);
    d[p + 2] = Math.round((px[p + 2]! * a + bg * (1 - a)) * 255);
    d[p + 3] = checker ? 255 : Math.round(a * 255);
  }
  x.putImageData(img, 0, 0);
}

/** The element's CSS text color as 0–255 RGB (theme-aware ink for canvases); mid gray when unknown. */
export function inkOf(el: Element): [number, number, number] {
  const s = globalThis.getComputedStyle?.(el)?.color ?? "";
  const m = /rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/.exec(s);
  return m ? [+m[1]!, +m[2]!, +m[3]!] : [160, 160, 160];
}

// ——— frame-paced work (thumbnails, previews: a few ms per frame, never a long task) ———

const work: { key: unknown; run: () => void }[] = [];
let pumping = false;
const pump = (): void => {
  const t0 = performance.now();
  while (work.length && performance.now() - t0 < 6) work.shift()!.run();
  if (work.length) nextFrame(pump); else pumping = false;
};
/** Run `fn` on a coming frame (an earlier request with the same key is replaced). */
export function onIdleFrame(key: unknown, fn: () => void): void {
  const i = work.findIndex((q) => q.key === key);
  if (i >= 0) work.splice(i, 1);
  work.push({ key, run: fn });
  if (!pumping) { pumping = true; nextFrame(pump); }
}
/** Run everything queued now (tests). */
export function flushFrames(): void { while (work.length) work.shift()!.run(); }

// ——— tools ———

/** Ids of the tools that have an option of this kind ("brush", "pattern", "gradient", "font"). */
export const toolsWith = (kind: string): string[] => allTools().filter((tl) => tl.options?.some((o) => o.kind === kind)).map((tl) => tl.id);

// ——— the active text layer (Character, Paragraph, Glyphs) ———

interface TypeSession { layerId: string | null; caret: number; anchor: number }
/** The type tool's open edit session (one history step from click to commit), if any. */
export const typeSession = (ed: Editor): TypeSession | null => (ed.shared.typeSession as TypeSession | null | undefined) ?? null;

/** The text layer the text panels edit: the one being typed in, else the active layer when it is text. */
export function activeText(ed: Editor): TextLayer | null {
  const d = ed.doc;
  if (!d) return null;
  const s = typeSession(ed), l = s?.layerId ? d.find(s.layerId) : d.active;
  return l && l.kind === "text" ? l : null;
}

/** The range the text panels change: the typed selection, else the whole text. */
export function textRange(ed: Editor, l: TextLayer): { a: number; b: number; all: boolean } {
  const s = typeSession(ed);
  if (s && s.layerId === l.id && s.anchor !== s.caret) return { a: Math.min(s.anchor, s.caret), b: Math.max(s.anchor, s.caret), all: false };
  return { a: 0, b: textLength(l.text), all: true };
}

/**
 * Change the active text layer's model as one undo step (inside an open typing session the change joins that
 * session's step). `fn` gets the text and the range to change.
 */
export function editActiveText(ed: Editor, label: string, fn: (t: TextData, r: { a: number; b: number; all: boolean }) => void): boolean {
  const d: ImageDocument | null = ed.doc, l = activeText(ed);
  if (!d || !l) return false;
  const r = textRange(ed, l), inSession = typeSession(ed)?.layerId === l.id;
  d.change(label, () => { fn(l.text, r); }, "type");
  // inside the session's open step nobody hears about it until commit: redraw now
  if (inSession) d.invalidate(null, true, true);
  return true;
}

// ——— inline rename ———

/** An inline name field (Enter or ✓ keeps, Escape cancels); `done(null)` when cancelled or left empty. */
export function renameField(label: string, initial: string, done: (name: string | null) => void): Element {
  const v = signal(initial);
  let closed = false;
  const finish = (ok: boolean): void => {
    if (closed) return;
    closed = true;
    const n = untrack(v).trim();
    done(ok && n ? n : null);
  };
  return h("div", { class: "m-pe-c-rename" },
    h(TextInput, {
      size: "sm", "aria-label": label,
      ref: (x: HTMLInputElement) => queueMicrotask(() => { x.focus?.(); x.select?.(); }),
      get value() { return v(); },
      setValue: (x: string) => v.set(x),
      onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); finish(true); } else if (e.key === "Escape") { e.stopPropagation(); finish(false); } },
    }),
    h(IconButton, { icon: CICONS.check, size: "sm", variant: "ghost", label: t`Rename`, onClick: () => finish(true) }));
}

// ——— compact fields ———

export interface NumFieldOpts {
  label: string;
  /** An icon shown before the field (the label is then its name only). */
  icon?: IconDef | undefined;
  value: () => number | null;
  set: (v: number) => void;
  min?: number | undefined;
  max?: number | undefined;
  step?: number | undefined;
  suffix?: string | undefined;
  cls?: string | undefined;
}
/** Icon (or short label) · number field. */
export function numField(o: NumFieldOpts): Element {
  return h("span", { class: `m-pe-c-num ${o.cls ?? ""}`, "m:tip": o.label },
    o.icon ? h("span", { class: "m-pe-c-num-icon", "aria-hidden": "true" }, svgIcon(o.icon as IconDef)) : h("span", { class: "m-pe-c-num-label" }, o.label),
    h(NumberInput, {
      size: "sm", "aria-label": o.label, min: o.min ?? null, max: o.max ?? null, step: o.step ?? 1, suffix: o.suffix,
      get value() { const v = o.value(); return v == null ? null : Math.round(v * 100) / 100; },
      setValue: (v: number | null) => { if (v != null && Number.isFinite(v)) o.set(v); },
    }));
}

export interface SliderFieldOpts {
  label: string;
  value: () => number;
  min: number;
  max: number;
  step?: number | undefined;
  unit?: string | undefined;
  /** While dragging. */
  live?: ((v: number) => void) | undefined;
  /** When the drag ends / a key changed it. */
  commit: (v: number) => void;
}
/** Label · slider · value (one row of the Brushes settings). */
export function sliderField(o: SliderFieldOpts): Element {
  const fmt = (v: number): string => `${Math.round(v * 10) / 10}${o.unit ?? ""}`;
  return h("div", { class: "m-pe-c-sfield" },
    h("span", { class: "m-pe-c-sfield-label", "aria-hidden": "true" }, o.label),
    h(Slider, {
      class: "m-pe-c-sfield-slider", "aria-label": o.label, min: o.min, max: o.max, step: o.step ?? 1,
      get value() { return o.value(); }, format: fmt, valueText: fmt,
      onChange: (v: number) => o.live?.(v),
      onCommit: (v: number) => o.commit(v),
    }));
}
