// Sortable behavior (march/behaviors/sortable): generic drag and drop of items inside a list, a grid, between
// containers that share a group, and nested containers (the innermost one under the pointer takes the drop). The
// pointer side is the drag behavior (threshold, capture, Escape, edge auto-scroll, long press on touch); the keyboard
// side is lift / move / drop with Space, the arrows and Escape, announced through the announcer. The behavior never
// moves DOM nodes the app owns: a ghost follows the pointer, a line shows where the item would land, and the drop is
// reported (`onDrop`) for the app to change its data; the items then glide from their old places (FLIP, motion engine).
import "./sortable.css";
import { draggable } from "../drag/index.ts";
import { dragGhost, type DragGhost } from "../drag/ghost.ts";
import { openLayer } from "../../dom/portal.ts";
import { play } from "../../motion/play.ts";
import { still } from "../../motion/engine/parts.ts";
import { t, messages } from "../../core/i18n.ts";
import { isRtl, listen, setStyle, clamp, type MaybeFn } from "../../core/util.ts";
import tr from "./tr.ts";

messages("tr", tr);

const announcer = () => import("../../managers/announcer/index.ts");
const say = (text: string): void => { if (text) void announcer().then((m) => m.announce(text)); };

/** How the drop position is read: a vertical list (default), a horizontal row, or a wrapped grid (reading order). */
export type SortAxis = "y" | "x" | "grid";

/** What a drop reports: the app moves the item in its data. `index` counts the target's items without the moved one. */
export interface SortDrop {
  /** Key of the moved item. */
  key: string;
  /** Id of the container it came from, and of the one it goes to (the same for a reorder). */
  from: string;
  to: string;
  /** Its index in `from` before the move, and its new index in `to` (counted without the item itself). */
  fromIndex: number;
  index: number;
  /** Made with the keyboard (Space, arrows, Space). */
  keyboard: boolean;
}

/** The item being dragged, as `accepts` sees it. */
export interface SortItem { key: string; from: string; el: HTMLElement }

/** Texts read by screen readers (each a function of the item's name and its position). */
export interface SortableLabels {
  lifted?: ((item: string, position: number, count: number) => string) | undefined;
  moved?: ((item: string, position: number, count: number, container: string) => string) | undefined;
  dropped?: ((item: string, position: number, count: number, container: string) => string) | undefined;
  cancelled?: ((item: string) => string) | undefined;
  /** Said when an item gets keyboard focus (its aria-description): how to move it. */
  hint?: string | undefined;
}

/** Options of sortable(). */
export interface SortableOptions {
  /** Called on the target container for each drop (and on the source too when it has its own handler); change your data there (`applyDrop` does it for lists keyed by container id). */
  onDrop: (drop: SortDrop) => void;
  /** This container's id in drops (default: its `data-sort-id`, else ""). */
  id?: string | undefined;
  /** Containers with the same group trade items (default: none, items stay in this container). */
  group?: string | undefined;
  /** Selector of the items (default "[data-key]"). An item belongs to the nearest sortable container around it. */
  items?: string | undefined;
  /** An item's key (default: its `data-key`). */
  key?: ((el: HTMLElement) => string) | undefined;
  /** "y" (default), "x" or "grid". */
  axis?: SortAxis | undefined;
  /** Selector of the part that starts a pointer drag (default: the whole item). */
  handle?: string | undefined;
  /** Whether this container takes an item (another container's too): return false to refuse it. */
  accepts?: ((item: SortItem) => boolean) | undefined;
  /** Off while it returns true. */
  disabled?: (() => boolean) | undefined;
  /** Touch only: ms of long press before a drag (default 200), so a moving finger still scrolls. */
  hold?: number | undefined;
  /** Container to auto-scroll near its edges (default: this container). */
  scroll?: HTMLElement | null | undefined;
  /** The copy that follows the pointer: true (default: a clone of the item), false, or your own node. */
  ghost?: boolean | ((el: HTMLElement) => HTMLElement) | undefined;
  /** false (or reduced motion): no glide, no ghost animation. */
  motion?: MaybeFn<unknown>;
  /** Space / Enter lifts a focused item, the arrows move it, Space drops, Escape cancels (default true). */
  keyboard?: boolean | undefined;
  /** An item's spoken name (default: its aria-label, else its text). */
  label?: ((el: HTMLElement) => string) | undefined;
  /** Texts read by screen readers. */
  labels?: SortableLabels | undefined;
  onStart?: ((item: SortItem) => void) | undefined;
  onCancel?: ((item: SortItem) => void) | undefined;
}

interface Box { left: number; top: number; right: number; bottom: number }

/**
 * Where a point lands among item boxes (the moved item left out): the index of the item it goes before. "y": by the
 * middle line of each box; "x": by the middle column (mirrored in RTL); "grid": reading order (rows, then the middle).
 */
export function dropIndex(boxes: readonly Box[], x: number, y: number, axis: SortAxis = "y", rtl = false): number {
  let n = 0;
  for (const b of boxes) {
    const mx = (b.left + b.right) / 2, my = (b.top + b.bottom) / 2;
    const past = axis === "y" ? y > my : axis === "x" ? (rtl ? x < mx : x > mx)
      : y > b.bottom || (y >= b.top && (rtl ? x < mx : x > mx));
    if (past) n++;
  }
  return n;
}

/** A copy of `list` with the item at `from` moved to `to` (`to` counted without the item). */
export function reorder<T>(list: readonly T[], from: number, to: number): T[] {
  const c = [...list];
  const [x] = c.splice(from, 1);
  if (from >= 0 && from < list.length) c.splice(clamp(to, 0, c.length), 0, x as T);
  return c;
}

/** Applies a drop to lists keyed by container id: `$lists = applyDrop($lists, d, (x) => x.id)`. Returns a new record. */
export function applyDrop<T>(lists: Readonly<Record<string, readonly T[]>>, d: SortDrop, keyOf: (item: T) => string): Record<string, T[]> {
  const out: Record<string, T[]> = {};
  for (const k in lists) out[k] = [...(lists[k] ?? [])];
  const src = out[d.from] ?? [], at = src.findIndex((x) => keyOf(x) === d.key);
  if (at < 0) return out;
  const [item] = src.splice(at, 1);
  const dst = (out[d.to] ??= []);
  dst.splice(clamp(d.index, 0, dst.length), 0, item as T);
  return out;
}

/** Applies a drop to a tree (nested containers whose id is the parent node's key; `root` is the top container's id). */
export function applyTreeDrop<T>(nodes: readonly T[], d: SortDrop, o: { key: (n: T) => string; children: (n: T) => readonly T[] | undefined; with: (n: T, children: T[]) => T; root?: string | undefined }): T[] {
  let moved: T | undefined;
  const take = (list: readonly T[]): T[] => list.flatMap((n) => {
    if (o.key(n) === d.key) { moved = n; return []; }
    const kids = o.children(n);
    return [kids ? o.with(n, take(kids)) : n];
  });
  const rest = take(nodes);
  if (moved === undefined) return [...nodes];
  const put = (list: T[], parent: string): T[] => {
    if (parent === d.to) { const c = [...list]; c.splice(clamp(d.index, 0, c.length), 0, moved as T); return c; }
    return list.map((n) => o.with(n, put([...(o.children(n) ?? [])], o.key(n))));
  };
  return put(rest, o.root ?? "");
}

// ── the live part ─────────────────────────────────────────────────────────────────────────────────────────────────

interface Inst { el: HTMLElement; o: SortableOptions }
const owners = new WeakMap<Element, Inst>();
const groups = new Map<string, Set<Inst>>();

const ITEMS = "[data-key]";
const idOf = (i: Inst): string => i.o.id ?? i.el.getAttribute("data-sort-id") ?? "";
const keyOf = (i: Inst, el: HTMLElement): string => i.o.key?.(el) ?? el.getAttribute("data-key") ?? "";
const nameOf = (i: Inst, el: HTMLElement): string => i.o.label?.(el) ?? el.getAttribute("aria-label") ?? (el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
const placeName = (i: Inst): string => i.el.getAttribute("aria-label") ?? i.el.getAttribute("data-sort-label") ?? idOf(i);
/** The sortable container an element belongs to (the nearest one around it). */
const ownerOf = (el: Element | null): Inst | undefined => {
  for (let p = el?.parentElement ?? null; p; p = p.parentElement) { const i = owners.get(p); if (i) return i; }
  return undefined;
};
/** The items of a container, in DOM order (items of nested containers left out). */
const itemsOf = (i: Inst): HTMLElement[] => Array.from(i.el.querySelectorAll<HTMLElement>(i.o.items ?? ITEMS)).filter((x) => ownerOf(x) === i);
const box = (el: Element): DOMRect => el.getBoundingClientRect();

interface Session { src: Inst; el: HTMLElement; key: string; fromIndex: number; to: Inst | null; index: number; keyboard: boolean }

/** Whether `target` takes the session's item. */
const takes = (target: Inst, s: Session): boolean => {
  if (target !== s.src && (!s.src.o.group || target.o.group !== s.src.o.group)) return false;
  if (target.o.disabled?.() || s.el.contains(target.el)) return false;
  return target.o.accepts?.({ key: s.key, from: idOf(s.src), el: s.el }) !== false;
};

/** The drop line: one node in the drag layer, placed between items (never inside the app's containers). */
function dropLine(doc: Document): { show(s: Session): void; close(): void } {
  const node = doc.createElement("div");
  node.className = "m-sort-line";
  node.setAttribute("aria-hidden", "true");
  let close: (() => void) | null = null;
  let over: HTMLElement | null = null;
  const mark = (el: HTMLElement | null): void => { if (over === el) return; over?.classList.remove("is-sort-over"); over = el; el?.classList.add("is-sort-over"); };
  return {
    show(s) {
      const to = s.to;
      mark(to?.el ?? null);
      if (!to) { setStyle(node, { display: "none" }); return; }
      close ??= openLayer("drag", node);
      const items = itemsOf(to).filter((x) => x !== s.el), axis = to.o.axis ?? "y", rtl = isRtl(to.el);
      const at = items[s.index], prev = items[s.index - 1], c = box(to.el);
      let x: number, y: number, w: number, h: number;
      if (!items.length) { const b = c; x = b.left + 6; y = b.top + 6; w = Math.max(b.width - 12, 2); h = 3; }
      else if (axis === "y") {
        const r = at ? box(at) : box(prev as Element);
        y = at ? (prev ? (box(prev).bottom + r.top) / 2 : r.top - 2) : r.bottom + 2;
        x = r.left; w = r.width; h = 3; y -= 1.5;
      } else {
        const r = at ? box(at) : box(prev as Element);
        const start = (b: DOMRect): number => (rtl ? b.right : b.left), end = (b: DOMRect): number => (rtl ? b.left : b.right);
        x = at ? (prev && box(prev).top === r.top ? (end(box(prev)) + start(r)) / 2 : start(r) + (rtl ? 2 : -2)) : end(r) + (rtl ? -2 : 2);
        y = r.top; h = r.height; w = 3; x -= 1.5;
      }
      setStyle(node, { display: null, left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
    },
    close() { mark(null); close?.(); close = null; },
  };
}

/** Item boxes by key in the given containers: where things were before a drop. */
const snapshot = (list: readonly Inst[]): Map<string, DOMRect> => {
  const m = new Map<string, DOMRect>();
  for (const i of list) for (const el of itemsOf(i)) m.set(keyOf(i, el), box(el));
  return m;
};
/** After the app redrew its lists: every item glides from its old box to its new one (FLIP on the motion engine). */
const glide = (list: readonly Inst[], before: Map<string, DOMRect>, motion: MaybeFn<unknown>): void => {
  if (still(motion)) return;
  queueMicrotask(() => {
    for (const i of list) for (const el of itemsOf(i)) {
      const a = before.get(keyOf(i, el));
      if (!a) continue;
      const b = box(el), dx = a.left - b.left, dy = a.top - b.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
      play(el, [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: 240, easing: "out", fill: "none" });
    }
  });
};
/** Focus the item with `key` in `i` once the app redrew it. */
const refocus = (i: Inst, key: string): void => queueMicrotask(() => { itemsOf(i).find((x) => keyOf(i, x) === key)?.focus(); });

/**
 * Make the items inside `el` sortable by pointer and keyboard. Returns the cleanup. Works as an action:
 * `<ul use:sortable={{ onDrop: (d) => $items = reorder($items, d.fromIndex, d.index) }}>`.
 */
export function sortable(el: HTMLElement, o: SortableOptions | null | undefined): () => void {
  // no options (`use:sortable={on ? opts : undefined}`): off
  if (!o) return () => {};
  const self: Inst = { el, o };
  owners.set(el, self);
  if (o.group) { let g = groups.get(o.group); if (!g) groups.set(o.group, g = new Set()); g.add(self); }
  let s: Session | null = null, ghost: DragGhost | null = null;
  const doc = el.ownerDocument;
  const line = dropLine(doc);

  const begin = (item: HTMLElement, keyboard: boolean): Session => {
    const items = itemsOf(self), key = keyOf(self, item);
    s = { src: self, el: item, key, fromIndex: items.indexOf(item), to: self, index: items.indexOf(item), keyboard };
    item.classList.add(keyboard ? "is-sort-lifted" : "is-sort-source");
    o.onStart?.({ key, from: idOf(self), el: item });
    return s;
  };
  const end = (ok: boolean): void => {
    const cur = s;
    if (!cur) return;
    s = null;
    cur.el.classList.remove("is-sort-source", "is-sort-lifted");
    line.close();
    const to = cur.to;
    const same = to === cur.src && cur.index === cur.fromIndex;
    const item = { key: cur.key, from: idOf(cur.src), el: cur.el };
    if (!ok || !to || same) {
      ghost?.close(); ghost = null;
      if (cur.keyboard) say((o.labels?.cancelled ?? ((n: string) => t`${n} put back.`))(nameOf(self, cur.el)));
      o.onCancel?.(item);
      if (cur.keyboard) cur.el.focus();
      return;
    }
    const scope = to === cur.src ? [to] : [cur.src, to];
    const before = snapshot(scope);
    if (ghost) { before.set(cur.key, box(ghost.el)); ghost.close(); ghost = null; }
    const count = itemsOf(to).filter((x) => x !== cur.el).length + 1;
    const drop: SortDrop = { key: cur.key, from: idOf(cur.src), to: idOf(to), fromIndex: cur.fromIndex, index: cur.index, keyboard: cur.keyboard };
    to.o.onDrop(drop);
    // a move between containers with their own handlers: the source hears it too (to take the item out)
    if (to !== cur.src && cur.src.o.onDrop !== to.o.onDrop) cur.src.o.onDrop(drop);
    glide(scope, before, o.motion);
    if (cur.keyboard) {
      say((o.labels?.dropped ?? ((n: string, p: number, c: number, w: string) => (w ? t`${n} dropped in ${w}, position ${p} of ${c}.` : t`${n} dropped, position ${p} of ${c}.`)))(nameOf(self, cur.el), cur.index + 1, count, to === cur.src ? "" : placeName(to)));
      refocus(to, cur.key);
    }
  };
  /** The container and index under the pointer. */
  const aim = (x: number, y: number): void => {
    if (!s) return;
    let hit: Element | null = doc.elementFromPoint?.(x, y) ?? null, to: Inst | null = null;
    for (let p: Element | null = hit; p; p = p.parentElement) { const i = owners.get(p); if (i && takes(i, s)) { to = i; break; } }
    s.to = to;
    if (to) s.index = dropIndex(itemsOf(to).filter((x2) => x2 !== s!.el).map(box), x, y, to.o.axis ?? "y", isRtl(to.el));
    hit = null;
    line.show(s);
  };

  // pointer: a press on an item (or its handle) of this container
  let pressed: HTMLElement | null = null;
  const offDrag = draggable(el, {
    hold: o.hold ?? 200, scroll: o.scroll === undefined ? el : o.scroll,
    disabled: o.disabled,
    onPress: (e) => {
      const t0 = e.target as Element | null;
      if (o.handle && !t0?.closest(o.handle)) return false;
      const item = t0?.closest<HTMLElement>(o.items ?? ITEMS) ?? null;
      if (!item || ownerOf(item) !== self || item.hasAttribute("data-sort-disabled") || s) return false;
      pressed = item;
      return true;
    },
    onStart: (p) => {
      if (!pressed) return;
      const item = pressed;
      begin(item, false);
      if (o.ghost !== false) {
        const r = box(item);
        const node = typeof o.ghost === "function" ? o.ghost(item) : item.cloneNode(true) as HTMLElement;
        node.classList.add("m-sort-ghost");
        node.classList.remove("is-sort-source");
        node.removeAttribute("tabindex");
        setStyle(node, { width: `${r.width}px`, height: `${r.height}px` });
        ghost = dragGhost(node, { offset: { x: r.left - p.clientX, y: r.top - p.clientY }, motion: o.motion });
        ghost.move(p.clientX, p.clientY);
      }
    },
    onMove: (p) => { ghost?.move(p.clientX, p.clientY); aim(p.clientX, p.clientY); },
    onEnd: (p, cancelled) => { if (!cancelled) aim(p.clientX, p.clientY); end(!cancelled); pressed = null; },
  });

  // keyboard: lift, move, drop
  const kb = o.keyboard !== false;
  const containers = (): Inst[] => {
    const all = o.group ? [...(groups.get(o.group) ?? [])] : [self];
    const live = all.filter((i) => i.el.isConnected !== false);
    if (typeof el.compareDocumentPosition === "function") return live.sort((a, b) => (a.el.compareDocumentPosition(b.el) & 4 ? -1 : 1));
    const order = Array.from(doc.querySelectorAll("*"));
    return live.sort((a, b) => order.indexOf(a.el) - order.indexOf(b.el));
  };
  const speakMove = (): void => {
    if (!s || !s.to) return;
    const count = itemsOf(s.to).filter((x) => x !== s!.el).length + 1;
    say((o.labels?.moved ?? ((n: string, p: number, c: number, w: string) => (w ? t`${n}: ${w}, position ${p} of ${c}.` : t`${n}: position ${p} of ${c}.`)))(nameOf(self, s.el), s.index + 1, count, s.to === s.src ? "" : placeName(s.to)));
  };
  const onKey = (e: KeyboardEvent): void => {
    const item = e.target as HTMLElement;
    if (s && !s.keyboard) return;
    if (!s) {
      if ((e.key !== " " && e.key !== "Enter") || o.disabled?.()) return;
      if (!item.matches?.(o.items ?? ITEMS) || ownerOf(item) !== self || item.hasAttribute("data-sort-disabled")) return;
      e.preventDefault();
      const cur = begin(item, true);
      line.show(cur);
      say((o.labels?.lifted ?? ((n: string, p: number, c: number) => t`${n} lifted, position ${p} of ${c}. Arrow keys move it, Space drops it, Escape puts it back.`))(nameOf(self, item), cur.index + 1, itemsOf(self).length));
      return;
    }
    const to = s.to ?? self, axis = to.o.axis ?? "y", rtl = isRtl(to.el);
    const others = itemsOf(to).filter((x) => x !== s!.el), n = others.length;
    const fwd = rtl ? "ArrowLeft" : "ArrowRight", back = rtl ? "ArrowRight" : "ArrowLeft";
    let next = s.index, jump = 0;
    const cols = (): number => { const tops = others.map((x) => Math.round(box(x).top)); const f = tops[0]; let c = 0; for (const v of tops) { if (v !== f) break; c++; } return Math.max(1, c); };
    switch (e.key) {
      case " ": case "Enter": e.preventDefault(); end(true); return;
      case "Escape": e.preventDefault(); end(false); return;
      case "Tab": end(false); return;
      case "Home": next = 0; break;
      case "End": next = n; break;
      case "ArrowUp": if (axis === "x") jump = -1; else next -= axis === "grid" ? cols() : 1; break;
      case "ArrowDown": if (axis === "x") jump = 1; else next += axis === "grid" ? cols() : 1; break;
      case fwd: if (axis === "y") jump = 1; else next += 1; break;
      case back: if (axis === "y") jump = -1; else next -= 1; break;
      default: return;
    }
    e.preventDefault();
    if (jump) {
      // the previous / next container of the group (in page order) that takes the item
      const list = containers().filter((i) => i === s!.to || takes(i, s!));
      const at = list.indexOf(to), dest = list[at + jump];
      if (!dest) return;
      s.to = dest;
      s.index = clamp(s.index, 0, itemsOf(dest).filter((x) => x !== s!.el).length);
    } else s.index = clamp(next, 0, n);
    line.show(s);
    speakMove();
  };
  const hint = (): string => o.labels?.hint ?? t`Press Space to move this item.`;
  const prepare = (): void => {
    if (!kb) return;
    for (const it of itemsOf(self)) {
      if (!it.hasAttribute("tabindex")) it.setAttribute("tabindex", "0");
      if (!it.hasAttribute("aria-description")) it.setAttribute("aria-description", hint());
    }
  };
  const MO = globalThis.MutationObserver;
  const mo = kb && MO ? new MO(prepare) : null;
  mo?.observe(el, { childList: true, subtree: true });
  prepare();
  const offKeys = kb ? listen(el, { keydown: onKey, focusout: (e: FocusEvent) => { if (s?.keyboard && e.target === s.el && !s.el.contains(e.relatedTarget as Node | null)) end(false); } }) : () => {};

  return () => {
    end(false);
    offDrag(); offKeys(); mo?.disconnect();
    owners.delete(el);
    if (o.group) groups.get(o.group)?.delete(self);
  };
}
