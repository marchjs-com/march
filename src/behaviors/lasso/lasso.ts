// Lasso behavior (march/behaviors/lasso): marquee multi-select. A press on the empty space of a container and a drag
// draws a box; every item it touches is selected (Shift adds to the selection, Ctrl / ⌘ toggles). The pointer side is
// the drag behavior (threshold, capture, Escape restores the selection, edge auto-scroll that grows the box). A click on
// the empty space clears the selection, Ctrl / ⌘ + A selects all and Escape clears it. The app owns the selection:
// `onChange(keys)` reports it, `selected()` gives the current one.
import "./lasso.css";
import { draggable } from "../drag/index.ts";
import { openLayer } from "../../dom/portal.ts";
import { listen, setStyle } from "../../core/util.ts";

/** How a lasso combines with the selection it started from. */
export type LassoMode = "replace" | "add" | "toggle";

/** Options of lasso(). */
export interface LassoOptions {
  /** The new selection (item keys in DOM order). */
  onChange: (keys: string[]) => void;
  /** The current selection (for Shift / Ctrl, and Escape that restores it). */
  selected?: (() => readonly string[]) | undefined;
  /** Selector of the items (default "[data-key]"). */
  items?: string | undefined;
  /** An item's key (default: its `data-key`). */
  key?: ((el: HTMLElement) => string) | undefined;
  /** Selector of presses that never start a lasso (default: the items, form fields, buttons and links). */
  ignore?: string | undefined;
  /** Px before the box appears (default 4). */
  threshold?: number | undefined;
  /** Container to auto-scroll near its edges (default: this one). */
  scroll?: HTMLElement | null | undefined;
  /** Report the selection while the box moves (default true) or only when it is let go. */
  live?: boolean | undefined;
  /** A click on the empty space clears the selection (default true). */
  clearOnClick?: boolean | undefined;
  /** Ctrl / ⌘ + A selects every item, Escape clears (default true; the container or an item must hold focus). */
  keyboard?: boolean | undefined;
  /** Off while it returns true. */
  disabled?: (() => boolean) | undefined;
  onStart?: (() => void) | undefined;
  onEnd?: ((keys: string[], cancelled: boolean) => void) | undefined;
}

interface Box { left: number; top: number; right: number; bottom: number }

/** Indexes of the boxes a rectangle touches. */
export function boxesHit(boxes: readonly Box[], r: Box): number[] {
  const out: number[] = [];
  boxes.forEach((b, i) => { if (b.right >= r.left && b.left <= r.right && b.bottom >= r.top && b.top <= r.bottom) out.push(i); });
  return out;
}

/** The selection after a lasso: `hit` replaces `base`, is added to it, or toggles it; in `order`. */
export function combine(order: readonly string[], base: readonly string[], hit: readonly string[], mode: LassoMode): string[] {
  const b = new Set(base), h = new Set(hit);
  return order.filter((k) => (mode === "replace" ? h.has(k) : mode === "add" ? b.has(k) || h.has(k) : b.has(k) !== h.has(k)));
}

const SKIP = "input, textarea, select, button, a[href], [contenteditable=''], [contenteditable='true']";
const SEP = "\u0000";

/**
 * Marquee selection over the items inside `el`. Returns the cleanup. Works as an action:
 * `<div use:lasso={{ selected: () => $sel, onChange: (k) => $sel = k }}>`.
 */
export function lasso(el: HTMLElement, o: LassoOptions | null | undefined): () => void {
  // no options (`use:lasso={on ? opts : undefined}`): off
  if (!o) return () => {};
  const doc = el.ownerDocument;
  const sel = o.items ?? "[data-key]";
  const skip = o.ignore ?? `${sel}, ${SKIP}`;
  const items = (): HTMLElement[] => Array.from(el.querySelectorAll<HTMLElement>(sel));
  const keyOf = (x: HTMLElement): string => o.key?.(x) ?? x.getAttribute("data-key") ?? "";
  const current = (): string[] => [...(o.selected?.() ?? [])];
  let node: HTMLElement | null = null, closeBox: (() => void) | null = null;
  let base: string[] = [], mode: LassoMode = "replace", last = "", keys: string[] = [];
  const report = (next: string[]): void => { const s = next.join(SEP); keys = next; if (s !== last) { last = s; o.onChange(next); } };
  const off = draggable(el, {
    threshold: o.threshold ?? 4, scroll: o.scroll === undefined ? el : o.scroll, disabled: o.disabled, ignore: skip,
    onPress: (e) => {
      // presses on an item (its own click / drag) or a control never start a lasso
      if ((e.target as Element | null)?.closest(skip)) return false;
      base = current(); last = base.join(SEP); keys = base;
      mode = e.shiftKey ? "add" : e.ctrlKey || e.metaKey ? "toggle" : "replace";
      return true;
    },
    onClick: (e) => { if (o.clearOnClick !== false && !e.shiftKey && !e.ctrlKey && !e.metaKey && base.length) report([]); },
    onStart: () => {
      node = doc.createElement("div");
      node.className = "m-lasso-box";
      node.setAttribute("aria-hidden", "true");
      closeBox = openLayer("drag", node);
      el.classList.add("is-lassoing");
      o.onStart?.();
    },
    onMove: (p) => {
      // the press point moves with the container's scroll: dx / dy include it
      const x0 = p.clientX - p.dx, y0 = p.clientY - p.dy;
      const r = { left: Math.min(x0, p.clientX), top: Math.min(y0, p.clientY), right: Math.max(x0, p.clientX), bottom: Math.max(y0, p.clientY) };
      setStyle(node, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.right - r.left}px`, height: `${r.bottom - r.top}px` });
      const all = items(), order = all.map(keyOf);
      const hits = new Set(boxesHit(all.map((x) => x.getBoundingClientRect()), r).map((i) => order[i] as string));
      const next = combine(order, base, [...hits], mode);
      for (const x of all) x.classList.toggle("is-lasso-hit", hits.has(keyOf(x)));
      if (o.live !== false) report(next); else keys = next;
    },
    onEnd: (_p, cancelled) => {
      closeBox?.(); closeBox = null; node = null;
      el.classList.remove("is-lassoing");
      for (const x of items()) x.classList.remove("is-lasso-hit");
      const out = cancelled ? base : keys;
      report(out);
      o.onEnd?.(out, cancelled);
    },
  });
  const offKeys = o.keyboard === false ? () => {} : listen(el, {
    keydown: (e: KeyboardEvent) => {
      if (o.disabled?.() || (e.target as Element | null)?.closest(SKIP)) return;
      if ((e.ctrlKey || e.metaKey) && (e.key === "a" || e.key === "A")) { e.preventDefault(); last = "0001"; report(items().map(keyOf)); }
      else if (e.key === "Escape" && current().length) { last = "0001"; report([]); }
    },
  });
  return () => { off(); offKeys(); closeBox?.(); };
}
