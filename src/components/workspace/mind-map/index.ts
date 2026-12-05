// MindMap (march/workspace): a central topic with branches growing right and left (balanced by size, or pinned),
// each first-level branch in its own colour, curved connectors, in a ZoomPan (zoom, pan, fit). It edits like an
// outliner: Enter adds a sibling, Tab a child, F2 or a double click renames in place, Delete removes, Space folds a
// branch, Ctrl+Z / Ctrl+Y undo and redo; the arrows move to the nearest topic in that direction. Every change glides on
// the motion engine (../structure.ts): topics move to their new places, new ones grow out of their parent.
// `bind:value` holds the tree; `readonly` turns editing off.
import "./mind-map.css";
import { signal, computed, effect, untrack, batch, type Accessor } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { For } from "../../../dom/for.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, uid, isRtl, setStyle, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { withColor, type ColorToken } from "../../../theme/colors.ts";
import { ZoomPan, type ZoomPanApi } from "../../photo/zoom-pan/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { TextInput } from "../../forms/text-input/index.ts";
import { mindLayout, curvePath, nearestBox, type PlacedNode, type TreeLayout } from "../tree-layout.ts";
import { glideLayout, reveal } from "../structure.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One topic. */
export interface MindNode {
  id: string;
  text: string;
  children?: readonly MindNode[] | undefined;
  /** Colour of this branch (first level; deeper topics take their branch's): a theme token. */
  color?: ColorToken | undefined;
  /** Starts folded. */
  collapsed?: boolean | undefined;
  /** First level: 1 right of the centre, -1 left (default: balanced). */
  side?: 1 | -1 | undefined;
}

/** What an own topic renderer gets besides the topic. */
export interface MindNodeState { depth: number; side: 1 | -1; color: string; collapsed: boolean; hidden: number; active: boolean }

/** Own texts. */
export interface MindMapLabels {
  /** The tree's name (default "Mind map"). */
  map?: string | undefined;
  /** Text of the central topic when no tree is given (default "Central topic"). */
  central?: string | undefined;
  /** Text of a new topic (default "New idea"). */
  newTopic?: string | undefined;
  /** The rename field's name (default "Topic"). */
  edit?: string | undefined;
  /** A folded branch's badge (default "Show 3 topics"). */
  expand?: ((hidden: number) => string) | undefined;
  /** Spoken: added, removed, undone (defaults translated). */
  added?: ((text: string) => string) | undefined;
  removed?: ((text: string) => string) | undefined;
  undone?: string | undefined;
  redone?: string | undefined;
  /** How to edit, said once on focus (default: the keys). */
  hint?: string | undefined;
}

export interface MindMapProps {
  /** The tree: the central topic with its children; with `setValue` (`bind:value`) edits write back (default: one central topic to grow from). @tr Ağaç: merkezdeki konu ve çocukları; `setValue` ile (`bind:value`) düzenlemeler geri yazılır (varsayılan: büyütülecek tek bir merkez konu). */
  value?: MaybeFn<MindNode | undefined>;
  /** Writes the edited tree back (`bind:value`). @tr Düzenlenen ağacı geri yazar (`bind:value`). */
  setValue?: ((tree: MindNode) => void) | undefined;
  /** Called with the tree after every edit. @tr Her düzenlemeden sonra ağaçla çağrılır. */
  onChange?: Handler<[tree: MindNode]> | undefined;
  /** No editing (navigation, folding and zoom stay). @tr Düzenleme yok (gezinme, katlama ve yakınlaştırma kalır). */
  readonly?: MaybeFn<boolean | undefined>;
  /** "both" (default), "right" or "left": where branches grow. @tr "both" (varsayılan), "right" ya da "left": dalların büyüdüğü yön. */
  sides?: MaybeFn<"both" | "right" | "left" | undefined>;
  /** Branch colours in order (default cat-1 … cat-8). @tr Sırasıyla dal renkleri (varsayılan cat-1 … cat-8). */
  colors?: readonly ColorToken[] | undefined;
  /** Called when a topic gets focus. @tr Bir konu odaklanınca çağrılır. */
  onSelect?: Handler<[node: MindNode]> | undefined;
  /** Own topic content (the bubble stays: position, focus, editing). @tr Kendi konu içeriğin (balon kalır: konum, odak, düzenleme). */
  node?: ((node: MindNode, state: MindNodeState) => unknown) | undefined;
  /** A topic's size from its text (default: by length). @tr Konunun metnine göre boyutu (varsayılan: uzunluğa göre). */
  size?: ((node: MindNode, depth: number) => readonly [number, number]) | undefined;
  /** The zoom bar (default true). @tr Yakınlaştırma çubuğu (varsayılan true). */
  controls?: boolean | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: MindMapLabels | undefined;
  /** false (or reduced motion): topics jump instead of gliding. @tr false (ya da azaltılmış hareket): konular kaymak yerine atlar. */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

const COLORS: readonly ColorToken[] = ["cat-1", "cat-2", "cat-3", "cat-4", "cat-5", "cat-6", "cat-7", "cat-8"];
const kidsOf = (n: MindNode): readonly MindNode[] => n.children ?? [];
let seq = 0;
const newId = (): string => `m${Date.now().toString(36)}${(++seq).toString(36)}`;

/** A copy of the tree with `fn` applied to the node `id` (fn returns the replacement, or null to remove it). */
function edit(tree: MindNode, id: string, fn: (n: MindNode, parent: MindNode | null) => MindNode | readonly MindNode[] | null): MindNode {
  const go = (n: MindNode, parent: MindNode | null): MindNode | readonly MindNode[] | null => {
    if (n.id === id) return fn(n, parent);
    const kids = n.children;
    if (!kids) return n;
    let changed = false;
    const next = kids.flatMap((c) => { const r = go(c, n); if (r !== c) changed = true; return r == null ? [] : Array.isArray(r) ? r : [r as MindNode]; });
    return changed ? { ...n, children: next } : n;
  };
  const r = go(tree, null);
  return r && !Array.isArray(r) ? (r as MindNode) : tree;
}

/** Default topic size: by text length (the centre is larger). */
const sizeByText = (n: MindNode, depth: number): readonly [number, number] => {
  const len = [...(n.text ?? "")].length;
  return depth === 0 ? [Math.min(280, Math.max(120, len * 9.5 + 48)), 52] : [Math.min(240, Math.max(64, len * 7.4 + 34)), depth === 1 ? 40 : 34];
};

/** `<MindMap bind:value={$tree} />` — edit with Enter, Tab, F2, Delete; arrows move. */
export function MindMap(props: MindMapProps): Element {
  const id = uid("m-mind");
  const L = (): MindMapLabels => props.labels ?? {};
  // no tree given: one central topic to grow from
  const given = (): MindNode => val(props.value) ?? { id: "root", text: L().central ?? t`Central topic` };
  const own = signal<MindNode>(untrack(given));
  const tree = (): MindNode => (props.setValue ? given() : own());
  if (!props.setValue) effect(() => { const v = given(); untrack(() => own.set(v)); });
  const ro = (): boolean => !!val(props.readonly);
  // undo / redo: whole trees (small), the newest last
  const past: MindNode[] = [], future: MindNode[] = [];
  const write = (next: MindNode, keepFuture = false): void => {
    const cur = untrack(tree);
    if (next === cur) return;
    past.push(cur); if (past.length > 100) past.shift();
    if (!keepFuture) future.length = 0;
    if (props.setValue) props.setValue(next); else own.set(next);
    props.onChange?.(next);
  };

  // folded branches: from the data at first, then the reader's
  const folded = signal<Set<string>>(untrack(() => { const s = new Set<string>(); const w = (n: MindNode): void => { if (n.collapsed) s.add(n.id); kidsOf(n).forEach(w); }; w(tree()); return s; }));
  const fold = (k: string, open?: boolean): void => { const s = new Set(untrack(folded)); if (open ?? s.has(k)) s.delete(k); else s.add(k); folded.set(s); };

  const rtl = signal(false);
  const depthOf = new Map<string, number>();
  const layout: Accessor<TreeLayout<MindNode>> = computed(() => {
    const root = tree(), f = folded();
    depthOf.clear();
    const walk = (n: MindNode, d: number): void => { depthOf.set(n.id, d); kidsOf(n).forEach((c) => walk(c, d + 1)); };
    walk(root, 0);
    return mindLayout(root, { key: (n) => n.id, children: kidsOf, size: (n) => (props.size ?? sizeByText)(n, depthOf.get(n.id) ?? 0) },
      { sides: val(props.sides) ?? "both", collapsed: (k) => f.has(k), rtl: rtl(), side: (n) => (n as MindNode).side, padding: 40 });
  });
  const glide = glideLayout(layout, () => val(props.motion));
  // branch colour: the first-level ancestor's
  const colorOf = computed(() => {
    const m = new Map<string, string>(), pal = props.colors ?? COLORS, root = tree();
    kidsOf(root).forEach((b, i) => { const c = b.color ?? pal[i % pal.length] ?? "primary"; const w = (n: MindNode): void => { m.set(n.id, c); kidsOf(n).forEach(w); }; w(b); });
    return m;
  });
  const hiddenCount = (n: MindNode): number => { let c = 0; const w = (x: MindNode): void => { for (const k of kidsOf(x)) { c++; w(k); } }; w(n); return c; };

  // STATE focus, rename
  const active = signal<string | null>(null), editing = signal<string | null>(null);
  const focusKey = (): string => { const a = active(), l = layout(); return a && l.byKey.has(a) ? a : l.nodes[0]?.key ?? ""; };
  const said = signal("");
  const say = (s: string): void => { said.set(""); queueMicrotask(() => said.set(s)); };
  let api: ZoomPanApi | null = null, view: HTMLElement | null = null, root!: HTMLElement;
  const nodeEl = (k: string): HTMLElement | null => root.querySelector<HTMLElement>(`[data-key="${globalThis.CSS?.escape?.(k) ?? k}"]`);
  const goTo = (k: string): void => {
    active.set(k);
    queueMicrotask(() => { const el = nodeEl(k); if (!el) return; if (!el.contains(root.ownerDocument.activeElement)) el.focus({ preventScroll: true }); reveal(view, el, api); });
    const n = untrack(layout).byKey.get(k)?.node;
    if (n) props.onSelect?.(n);
  };
  const find = (k: string): { node: MindNode; parent: MindNode | null } | null => {
    let out: { node: MindNode; parent: MindNode | null } | null = null;
    const w = (n: MindNode, p: MindNode | null): void => { if (out) return; if (n.id === k) { out = { node: n, parent: p }; return; } kidsOf(n).forEach((c) => w(c, n)); };
    w(untrack(tree), null);
    return out;
  };

  // edits
  const fresh = (): MindNode => ({ id: newId(), text: L().newTopic ?? t`New idea` });
  const addChild = (k: string): void => {
    const n = fresh();
    write(edit(untrack(tree), k, (x) => ({ ...x, children: [...kidsOf(x), n] })));
    fold(k, true);
    say(L().added?.(n.text) ?? t`${n.text} added.`);
    queueMicrotask(() => { goTo(n.id); editing.set(n.id); });
  };
  const addSibling = (k: string): void => {
    const f = find(k);
    if (!f?.parent) { addChild(k); return; }
    const n = fresh();
    write(edit(untrack(tree), f.parent.id, (p) => { const c = [...kidsOf(p)], i = c.findIndex((x) => x.id === k); c.splice(i + 1, 0, f.node.side ? { ...n, side: f.node.side } : n); return { ...p, children: c }; }));
    say(L().added?.(n.text) ?? t`${n.text} added.`);
    queueMicrotask(() => { goTo(n.id); editing.set(n.id); });
  };
  const remove = (k: string): void => {
    const f = find(k);
    if (!f?.parent) return;
    const sibs = kidsOf(f.parent), i = sibs.findIndex((x) => x.id === k);
    const next = sibs[i + 1]?.id ?? sibs[i - 1]?.id ?? f.parent.id;
    write(edit(untrack(tree), k, () => null));
    say(L().removed?.(f.node.text) ?? t`${f.node.text} removed.`);
    goTo(next);
  };
  const rename = (k: string, text: string): void => {
    editing.set(null);
    const s = text.trim();
    if (s && s !== find(k)?.node.text) write(edit(untrack(tree), k, (x) => ({ ...x, text: s })));
    queueMicrotask(() => nodeEl(k)?.focus({ preventScroll: true }));
  };
  const undo = (redo = false): void => {
    const from = redo ? future : past, to = redo ? past : future, prev = from.pop();
    if (!prev) return;
    to.push(untrack(tree));
    if (props.setValue) props.setValue(prev); else own.set(prev);
    props.onChange?.(prev);
    say(redo ? L().redone ?? t`Redone.` : L().undone ?? t`Undone.`);
  };

  const onKey = (e: KeyboardEvent, k: string): void => {
    if (untrack(editing) === k) return;
    const l = untrack(layout), n = l.byKey.get(k);
    if (!n) return;
    const mod = e.ctrlKey || e.metaKey;
    if (mod && (e.key === "z" || e.key === "Z") && !ro()) { e.preventDefault(); undo(e.shiftKey); return; }
    if (mod && (e.key === "y" || e.key === "Y") && !ro()) { e.preventDefault(); undo(true); return; }
    const dirs: Record<string, "up" | "down" | "left" | "right"> = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };
    if (dirs[e.key]) {
      e.preventDefault();
      // a folded branch opens when the arrow points into it
      if (n.collapsed && ((e.key === "ArrowRight" && n.side === 1) || (e.key === "ArrowLeft" && n.side === -1)) && n.depth > 0) { fold(k, true); return; }
      const to = nearestBox(n, l.nodes, dirs[e.key] as "up");
      if (to) goTo(to.key);
      return;
    }
    switch (e.key) {
      case "Home": e.preventDefault(); goTo(l.nodes[0]?.key ?? k); return;
      case " ": e.preventDefault(); if (n.branch) fold(k); return;
    }
    if (ro()) return;
    switch (e.key) {
      case "Enter": e.preventDefault(); if (e.shiftKey) addChild(k); else addSibling(k); return;
      case "Tab": if (e.shiftKey) return; e.preventDefault(); addChild(k); return;
      case "F2": e.preventDefault(); editing.set(k); return;
      case "Delete": case "Backspace": e.preventDefault(); remove(k); return;
    }
  };

  const content = (n: Accessor<PlacedNode<MindNode>>, k: string): unknown => {
    const state = (): MindNodeState => ({ depth: n().depth, side: n().side, color: colorOf().get(k) ?? "primary", collapsed: n().collapsed, hidden: n().collapsed ? hiddenCount(n().node) : 0, active: focusKey() === k });
    return [
      () => (editing() === k
        ? h(TextInput, {
          class: "m-mind-edit", size: "sm", value: n().node.text, "aria-label": L().edit ?? t`Topic`,
          ref: (el: HTMLInputElement) => queueMicrotask(() => { el.focus(); el.select?.(); }),
          onKeyDown: (e: KeyboardEvent) => {
            e.stopPropagation();
            if (e.key === "Enter") { e.preventDefault(); rename(k, (e.target as HTMLInputElement).value); }
            else if (e.key === "Escape") { e.preventDefault(); editing.set(null); queueMicrotask(() => nodeEl(k)?.focus()); }
          },
          onBlur: (e: FocusEvent) => { if (untrack(editing) === k) rename(k, (e.target as HTMLInputElement).value); },
        })
        : props.node ? props.node(n().node, state()) : h("span", { class: "m-mind-text" }, () => n().node.text)),
      () => (n().collapsed ? h(Badge, {
        class: "m-mind-fold", count: () => hiddenCount(n().node), max: 99, tone: "primary", ariaLabel: () => L().expand?.(hiddenCount(n().node)) ?? t`Show ${hiddenCount(n().node)} topics`,
        onClick: (e: MouseEvent) => { e.stopPropagation(); fold(k, true); },
      }) : null),
    ];
  };

  const row = (n: Accessor<PlacedNode<MindNode>>): Element => {
    const k = untrack(n).key;
    const el = h("div", {
      class: () => cx("m-mind-node", `m-mind-d${Math.min(n().depth, 2)}`, n().side < 0 ? "is-start" : "is-end", focusKey() === k && "is-active", editing() === k && "is-editing", n().collapsed && "is-collapsed"),
      role: "treeitem", id: `${id}-${k}`, "data-key": k, tabindex: () => (focusKey() === k ? "0" : "-1"),
      "aria-level": () => String(n().depth + 1), "aria-posinset": () => String(n().pos), "aria-setsize": () => String(n().of),
      "aria-expanded": () => (n().branch ? String(!n().collapsed) : null), "aria-label": () => n().node.text,
      onClick: () => { active.set(k); el.focus({ preventScroll: true }); },
      onDblClick: (e: MouseEvent) => { e.stopPropagation(); if (!ro()) editing.set(k); },
      onKeyDown: (e: KeyboardEvent) => onKey(e, k),
      onFocusIn: () => { if (untrack(active) !== k) { active.set(k); const x = untrack(layout).byKey.get(k)?.node; if (x) props.onSelect?.(x); } },
    }, content(n, k)) as HTMLElement;
    withColor(el, () => (n().depth === 0 ? null : colorOf().get(k)));
    effect(() => { const b = glide.box(k); if (b) setStyle(el, { transform: `translate(${b.x}px, ${b.y}px)`, width: `${b.w}px`, height: `${b.h}px`, opacity: b.alpha < 1 ? String(b.alpha) : null }); });
    return el;
  };
  const link = (n: Accessor<PlacedNode<MindNode>>): Element => {
    const k = untrack(n).key;
    const p = h("path", {
      class: () => cx("m-mind-link", `m-mind-l${Math.min(n().depth, 3)}`),
      d: () => { const a = glide.box(n().parent as string), b = glide.box(k); return a && b ? curvePath(a, b) : ""; },
      opacity: () => { const b = glide.box(k); return b && b.alpha < 1 ? String(b.alpha) : null; },
    }) as Element;
    return withColor(p, () => colorOf().get(k));
  };

  const linked = computed(() => layout().nodes.filter((n) => n.parent));
  const canvas = h("div", { class: "m-mind-canvas", style: () => ({ width: `${layout().width}px`, height: `${layout().height}px` }) },
    h("svg", { class: "m-mind-links", "aria-hidden": "true", width: () => layout().width, height: () => layout().height }, h(For, { each: linked, key: "key", children: link })),
    h("div", { class: "m-mind-nodes", role: "tree", "aria-label": () => L().map ?? t`Mind map`, "aria-describedby": `${id}-hint` },
      h(For, { each: () => layout().nodes, key: "key", children: row })));

  root = h("div", { class: () => cx("m-mind", ro() && "is-readonly", val(props.class)) },
    h(ZoomPan, {
      class: "m-mind-view", contentWidth: () => layout().width, contentHeight: () => layout().height, pixelGrid: false, max: 3,
      controls: props.controls === false ? false : ["out", "percent", "in", "fit"], motion: () => val(props.motion) !== false && val(props.motion) !== "none",
      labels: { view: L().map ?? t`Mind map` }, api: (a: ZoomPanApi) => { api = a; view = root.querySelector(".m-zp-view"); },
    }, canvas),
    h("p", { id: `${id}-hint`, class: "m-sr-only" }, () => L().hint ?? (ro() ? t`Arrow keys move between topics, Space folds a branch.` : t`Arrow keys move between topics. Enter adds a topic, Tab adds a subtopic, F2 renames, Delete removes, Space folds a branch, Ctrl+Z undoes.`)),
    h("p", { class: "m-sr-only", role: "status", "aria-live": "polite" }, said)) as HTMLElement;
  queueMicrotask(() => batch(() => rtl.set(isRtl(root))));
  return root;
}
