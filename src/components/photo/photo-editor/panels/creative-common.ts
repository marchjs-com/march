// Shared parts of the creative panels (Color, Swatches, Gradients, Patterns, Brushes, Character, Paragraph, Glyphs,
// Actions): color text helpers, per-editor panel state kept in ed.shared, roving focus over tile grids, file save /
// load, the motion switch, and the panels' own icons (drawn here on March's 24-px grid).
import "./creative.css";
import { signal, untrack, type Signal } from "../../../../core/reactive.ts";
import { messages } from "../../../../core/i18n.ts";
import { roving } from "../../../../ui/focus.ts";
import { still } from "../../../../motion/engine/parts.ts";
import { play } from "../../../../motion/play.ts";
import { defineIcon } from "../../../../icons/svg.ts";
import type { RGBA } from "../../../../image/doc/index.ts";
import type { Editor } from "../editor.ts";
import tr from "./tr-creative.ts";

messages("tr", tr);

const h2 = (v: number): string => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, "0");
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
};
