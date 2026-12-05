// TreeSelect (march/entry): a field that opens a Popover with a TreeView to pick from a hierarchy — one node, or several
// with checkboxes. With `multiple` a parent's box is tri-state: checking it checks every node under it, a partly checked
// branch shows the mixed dash, and the field shows the topmost fully checked nodes as removable Chips ("+N" when there
// are more than `maxChips`). A filter keeps the path to every hit (TreeView's search, matches marked), and on opening
// the tree is expanded to the chosen nodes and scrolled to the first. New chips pop in on the motion engine.
import "../../../ui/field.css";
import "./tree-select.css";
import { signal, computed, effect, untrack, type Signal } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { For } from "../../../dom/for.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, on, setStyle, type MaybeFn, type Handler } from "../../../core/util.ts";
import { model, ctl, type ControlProps } from "../../../forms/util.ts";
import { locked, isActivateKey } from "../../../ui/behave.ts";
import { ownIcon } from "../../../ui/parts.ts";
import { play, type Played } from "../../../motion/play.ts";
import { still, motionPreset } from "../../../motion/engine/parts.ts";
import { Popover } from "../../overlays/popover/index.ts";
import { TreeView, type TreeViewNode, type TreeViewApi } from "../../data/tree-view/index.ts";
import { SearchBox } from "../../forms/search-box/index.ts";
import { Checkbox } from "../../forms/checkbox/index.ts";
import { Chip } from "../../actions/chip/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { Button } from "../../actions/button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { chevronDown } from "../../../icons/glyphs/chevronDown.ts";
import { x as xIcon } from "../../../icons/glyphs/x.ts";
import type { IconProp } from "../../../icons/types.ts";
import tr from "./tr.ts";

messages("tr", tr);

export type { TreeViewNode as TreeSelectNode } from "../../data/tree-view/index.ts";

/** Every text TreeSelect writes (all translated by default). */
export interface TreeSelectLabels {
  /** The field while nothing is chosen (default "Choose…"). */
  placeholder?: string | undefined;
  /** Placeholder and name of the filter (default "Filter"). */
  search?: string | undefined;
  /** Name of the clear button (default "Clear"). */
  clear?: string | undefined;
  /** Name of the tree and the panel (default "Options"). */
  tree?: string | undefined;
  /** Name of a chip's remove button (default "Remove Ankara"). */
  remove?: ((label: string) => string) | undefined;
  /** The "+N" after the chips and its spoken name (defaults "+3", "3 more"). */
  more?: ((count: number) => string) | undefined;
  moreName?: ((count: number) => string) | undefined;
  /** The count in the panel's footer (default "3 selected"). */
  selected?: ((count: number) => string) | undefined;
  /** The footer's close button (default "Done"). */
  done?: string | undefined;
  /** The tree with no nodes, and a filter with no hit (TreeView's texts). */
  empty?: string | undefined;
  noMatch?: ((query: string) => string) | undefined;
}

/** How a new chip comes in: "pop" (default), "fade", "none" / false, or your own `(el) => playback`. */
export type TreeSelectMotion = "pop" | "fade" | "none" | false | ((el: HTMLElement) => Played | void);

export interface TreeSelectProps extends ControlProps<string | null | string[]> {
  /** The tree: `[{ id, label, children?, icon?, meta?, disabled? }]` (TreeView nodes, or an accessor). @tr Ağaç: `[{ id, label, children?, icon?, meta?, disabled? }]` (TreeView düğümleri ya da bir erişimci). */
  nodes: MaybeFn<readonly TreeViewNode[]>;
  /** Several nodes with checkboxes; the value is an array of ids. @tr Onay kutularıyla birden çok düğüm; değer kimlik dizisidir. */
  multiple?: boolean | undefined;
  /** With `multiple`: a parent checks and unchecks every node under it and shows a mixed box when partly checked; the value holds the checked leaves (default true). false: every box stands alone. @tr `multiple` ile: üst düğüm altındaki her düğümü işaretler / kaldırır, kısmen işaretliyken karışık kutu gösterir; değer işaretli yaprakları tutar (varsayılan true). false: her kutu bağımsızdır. */
  cascade?: boolean | undefined;
  /** Single choice: only leaves can be picked (Enter and a click on a branch open it). @tr Tek seçim: yalnız yapraklar seçilebilir (daldaki Enter ve tıklama onu açar). */
  leavesOnly?: boolean | undefined;
  /** A filter above the tree that keeps the path to every hit (default true). @tr Ağacın üstünde her eşleşmeye giden yolu koruyan süzgeç (varsayılan true). */
  search?: MaybeFn<boolean | undefined>;
  /** Chips shown in the field before "+N" (default 3). @tr Alanda "+N"den önce gösterilen chip sayısı (varsayılan 3). */
  maxChips?: MaybeFn<number | undefined>;
  /** Placeholder of the field (default "Choose…"). @tr Alanın yer tutucusu (varsayılan "Choose…"). */
  placeholder?: MaybeFn<string | undefined>;
  /** A clear button while something is chosen (default true). @tr Bir şey seçiliyken temizle düğmesi (varsayılan true). */
  clearable?: MaybeFn<boolean | undefined>;
  /** Height of the tree, px (default 280). @tr Ağacın yüksekliği, px (varsayılan 280). */
  height?: number | undefined;
  /** Folder / file icons for nodes without one (default true; with `multiple` the checkbox takes their place). @tr İkonu olmayan düğümler için klasör / dosya ikonları (varsayılan true; `multiple` ile yerlerini onay kutusu alır). */
  icons?: boolean | undefined;
  /** Draws a chip's text: `(node) => node` (default: its label). @tr Bir chip'in metnini çizer: `(node) => node` (varsayılan: etiketi). */
  renderChip?: ((node: TreeViewNode) => unknown) | undefined;
  /** A chip's remove button: false hides it (Clear still empties), or your own icon. @tr Chip'in kaldırma düğmesi: false gizler (Temizle yine boşaltır) ya da kendi ikonunuz. */
  removeIcon?: IconProp;
  /** Icon of the clear button (default ×). @tr Temizle düğmesinin ikonu (varsayılan ×). */
  clearIcon?: IconProp;
  /** Field size: "sm" or "md" (default). @tr Alan boyutu: "sm" ya da "md" (varsayılan). */
  size?: MaybeFn<"sm" | "md" | undefined>;
  /** How a new chip comes in: "pop" (default), "fade", "none" / false, or `(el) => playback`; off also stills the tree's own animations. @tr Yeni chip'in gelişi: "pop" (varsayılan), "fade", "none" / false ya da `(el) => playback`; kapalıyken ağacın kendi animasyonları da durur. */
  motion?: MaybeFn<TreeSelectMotion | undefined>;
  /** Every text: placeholder, filter, clear, chips, footer, empty states. @tr Bütün metinler: yer tutucu, süzgeç, temizle, chip'ler, alt bilgi, boş durumlar. */
  labels?: TreeSelectLabels | undefined;
  /** Called when the panel opens or closes. @tr Panel açılınca ya da kapanınca çağrılır. */
  onOpenChange?: Handler<[open: boolean]> | undefined;
}

type Check = "on" | "mixed" | "off";

/**
 * A field that opens a tree: `<TreeSelect nodes={departments} bind:value={$team} />` (one id), or `multiple` with
 * tri-state checkboxes: `<TreeSelect nodes={regions} multiple bind:value={$cities} />` (the checked leaves' ids).
 */
export function TreeSelect(props: TreeSelectProps): Element {
  const multi = !!props.multiple, cascade = multi && props.cascade !== false;
  const [get, set] = model<string | null | string[]>(props, multi ? [] : null);
  const L = (): TreeSelectLabels => props.labels ?? {};
  const raw = (): readonly TreeViewNode[] => val(props.nodes) ?? [];
  const open = signal(false), query = signal("");
  const motionOff = (): boolean => still(props.motion as MaybeFn<unknown>);
  let trigger!: HTMLElement, tree: TreeViewApi | null = null;

  // ---- the tree's index: every node by id, its parent, and the enabled leaves under it (in tree order)
  const index = computed(() => {
    const byId = new Map<string, TreeViewNode>(), parent = new Map<string, string | null>(), leaves = new Map<string, string[]>(), order: string[] = [];
    const walk = (list: readonly TreeViewNode[], p: string | null): string[] => {
      const out: string[] = [];
      for (const n of list) {
        byId.set(n.id, n); parent.set(n.id, p); order.push(n.id);
        const own = n.children?.length ? walk(n.children, n.id) : n.disabled ? [] : [n.id];
        leaves.set(n.id, own);
        out.push(...own);
      }
      return out;
    };
    walk(raw(), null);
    return { byId, parent, leaves, order };
  });
  const values = (): string[] => { const v = get(); return multi ? (Array.isArray(v) ? v : []) : v == null || v === "" ? [] : [String(v)]; };
  const chosen = computed(() => new Set(values()));
  // the state of every box: a leaf is on when chosen; a parent is on when all its enabled leaves are, mixed when some are
  const checks = computed((): Map<string, Check> => {
    const m = new Map<string, Check>(), set0 = chosen(), { byId, leaves } = index();
    for (const [nid, n] of byId) {
      if (!cascade || !n.children?.length) { m.set(nid, set0.has(nid) ? "on" : "off"); continue; }
      const l = leaves.get(nid) ?? [], k = l.filter((x) => set0.has(x)).length;
      m.set(nid, l.length && k === l.length ? "on" : k ? "mixed" : "off");
    }
    return m;
  });
  const stateOf = (nid: string): Check => checks().get(nid) ?? "off";
  /** The chips: the topmost fully checked nodes (cascade), else every chosen id; in tree order. */
  const chips = computed((): TreeViewNode[] => {
    const { byId, parent, order } = index(), c = checks();
    if (!cascade) return order.filter((k) => chosen().has(k)).map((k) => byId.get(k)!);
    return order.filter((k) => c.get(k) === "on" && (() => { for (let p = parent.get(k) ?? null; p; p = parent.get(p) ?? null) if (c.get(p) === "on") return false; return true; })()).map((k) => byId.get(k)!);
  });

  // ---- choosing
  const close = (refocus: boolean): void => { open.set(false); if (refocus) trigger?.focus(); };
  const toggle = (nid: string, want?: boolean): void => {
    const { byId, leaves, order } = untrack(index), n = byId.get(nid);
    if (!n || untrack(() => locked(props))) return;
    const cur = new Set(untrack(values));
    const on = want ?? untrack(() => stateOf(nid)) !== "on";
    const keys = cascade ? leaves.get(nid) ?? [] : n.disabled ? [] : [nid];
    // a removed chip may hold a disabled leaf too: it goes with its parent when asked for explicitly
    if (cascade && want === false) for (const k of order) if (byId.get(k) && !byId.get(k)!.children?.length && isUnder(k, nid)) cur.delete(k);
    for (const k of keys) if (on) cur.add(k); else cur.delete(k);
    set(order.filter((k) => cur.has(k)));
  };
  function isUnder(k: string, anc: string): boolean { const par = untrack(index).parent; for (let p: string | null | undefined = k; p; p = par.get(p)) if (p === anc) return true; return false; }
  const act = (nid: string): void => {
    const n = untrack(index).byId.get(nid);
    if (!n || n.disabled || untrack(() => locked(props))) return;
    if (multi) { toggle(nid); return; }
    if (props.leavesOnly && n.children?.length) return;
    set(nid);
    close(true);
  };
  // the tree's own selection mirrors the value (aria-selected): fully checked nodes, or the one chosen
  const mirror = (): string[] => (multi ? [...untrack(checks)].filter(([, s]) => s === "on").map(([k]) => k) : untrack(values));
  let pushing = false, clicked: string | null = null;
  const push = (): void => { if (!tree) return; pushing = true; try { tree.select(mirror()); } finally { pushing = false; } };
  effect(() => { checks(); untrack(push); });

  // ---- the panel: filter + tree (+ footer with the count when several can be chosen)
  const marked = computed((): readonly TreeViewNode[] => {
    if (!multi) return raw();
    const map = (list: readonly TreeViewNode[]): TreeViewNode[] => list.map((n) => ({
      ...n,
      // the box is drawn (the row is the tree item; a click anywhere on it toggles)
      icon: () => [h("span", { class: "m-trs-mark", "aria-hidden": "true" }, h(Checkbox, { tabIndex: -1, get value() { return stateOf(n.id) === "on"; }, get indeterminate() { return stateOf(n.id) === "mixed"; }, disabled: !!n.disabled })), n.icon ?? null],
      ...(n.children ? { children: map(n.children) } : null),
    }));
    return map(raw());
  });
  const panel = (): Element => {
    const { parent } = untrack(index), first = untrack(values)[0];
    const up = new Set<string>();
    for (const k of untrack(values)) for (let p = parent.get(k) ?? null; p; p = parent.get(p) ?? null) up.add(p);
    const tv = h(TreeView, {
      nodes: marked, selection: multi ? "multiple" : "single", selected: mirror(), expanded: [...up], search: query, height: props.height ?? 280,
      icons: multi ? false : props.icons !== false, animate: !motionOff(), label: () => L().tree ?? t`Options`, class: "m-trs-tree",
      labels: { ...(L().empty ? { empty: L().empty! } : null), ...(L().noMatch ? { noMatch: L().noMatch! } : null) },
      api: (a: TreeViewApi) => { tree = a; },
      // only a click or Enter / Space (handled here) changes the value; the tree's other selection moves go back
      onSelect: () => { if (pushing) return; const c = clicked; clicked = null; if (c) act(c); push(); },
    }) as HTMLElement;
    const wrap = h("div", { class: "m-trs-body" }, tv) as HTMLElement;
    on(wrap, "click", (e: MouseEvent) => {
      const t0 = e.target as Element, row = t0.closest?.<HTMLElement>(".m-tv-row");
      clicked = row && !t0.closest("[data-chev]") ? row.dataset["id"] ?? null : null;
    }, true);
    on(wrap, "keydown", (e: KeyboardEvent) => {
      if (e.target !== tv || !isActivateKey(e)) return;
      const cur = tv.getAttribute("aria-activedescendant"), row = cur ? tv.querySelector<HTMLElement>(`#${cur}`) : null, nid = row?.dataset["id"];
      const n = nid ? untrack(index).byId.get(nid) : undefined;
      if (!n || (!multi && props.leavesOnly && n.children?.length)) return;
      e.preventDefault(); e.stopPropagation();
      act(n.id);
    }, true);
    if (first) queueMicrotask(() => { tree?.reveal(first, { select: false }); push(); });
    return h("div", { class: "m-trs-pop" },
      val(props.search) === false ? null : h(SearchBox, {
        class: "m-trs-search", size: "sm", value: query, debounce: 0, placeholder: () => L().search ?? t`Filter`, label: () => L().search ?? t`Filter`,
        onKeyDown: (e: KeyboardEvent) => { if (e.key === "ArrowDown") { e.preventDefault(); tree?.focus(); } },
      }),
      wrap,
      multi ? h("div", { class: "m-trs-foot" },
        h("span", { class: "m-trs-count", "aria-live": "polite" }, () => L().selected?.(values().length) ?? t`${values().length} selected`),
        h(Button, { size: "sm", variant: "primary", onClick: () => close(true) }, () => L().done ?? t`Done`)) : null) as Element;
  };

  // ---- the field: chips (several) or the label (one), the trigger, "+N" and the clear button
  const maxChips = (): number => val(props.maxChips) ?? 3;
  let firstChips = true;
  const chipEl = (node: () => TreeViewNode): Element => {
    const n = untrack(node), fixed = props.removeIcon === false || locked(props);
    const el = h("span", { class: "m-trs-chip", role: "listitem" }, h(Chip, {
      size: "sm", tone: "primary", removeLabel: () => L().remove?.(n.label) ?? t`Remove ${n.label}`,
      ...(fixed ? null : { removeIcon: props.removeIcon, onRemove: () => { toggle(n.id, false); trigger.focus(); } }),
    }, () => (props.renderChip ? props.renderChip(node()) : node().label))) as HTMLElement;
    if (!firstChips && !motionOff()) {
      const m = val(props.motion as MaybeFn<unknown>);
      queueMicrotask(() => { if (typeof m === "function") (m as (el: HTMLElement) => unknown)(el); else play(el, m === "fade" ? [{ opacity: 0 }, { opacity: 1 }] : motionPreset("pop"), { duration: 220, easing: "spring", fill: "none" }); });
    }
    return el;
  };
  const shownChips = computed(() => chips().slice(0, maxChips()));
  const rest = (): number => Math.max(0, chips().length - maxChips());
  const display = (): unknown => {
    const v = values();
    if (!v.length) return h("span", { class: "m-trs-placeholder" }, () => val(props.placeholder) ?? L().placeholder ?? t`Choose…`);
    if (multi) return null;
    const n = index().byId.get(v[0]!);
    return h("span", { class: "m-trs-text" }, n?.label ?? v[0]);
  };
  const c = ctl(props);
  trigger = h(Button, {
    class: "m-trs-trigger", variant: "ghost", size: () => val(props.size) ?? "md", iconEnd: chevronDown, disabled: () => !!props.disabled,
    id: c.id, "aria-label": () => {
      const name = c["aria-label"]();
      // a given name adds the count; without one the Field's <label> names the button (an aria-label would hide it)
      return name && multi && values().length ? `${name}: ${L().selected?.(values().length) ?? t`${values().length} selected`}` : name;
    },
    "aria-labelledby": () => props.labelledby ?? null, "aria-describedby": c["aria-describedby"], "aria-invalid": c["aria-invalid"], onBlur: props.onBlur, onFocus: props.onFocus,
  }, display) as HTMLElement;
  const field: HTMLElement = h("div", {
    class: () => cx("m-trs", multi && "m-trs-multi", val(props.size) === "sm" && "m-trs-sm", locked(props) && "is-locked", props.disabled && "is-disabled", c["aria-invalid"]() && "is-invalid", open() && "is-open", val(props.class as MaybeFn<unknown>) as string),
    onClick: (e: MouseEvent) => { if (e.target === field) trigger.click(); },
  },
  multi ? h("div", { class: "m-trs-chips", role: "list", "aria-label": () => L().tree ?? t`Options` },
    h(For, { each: shownChips, key: "id", children: chipEl }),
    () => (rest() ? h(Badge, { class: "m-trs-more", tone: "neutral", ariaLabel: () => L().moreName?.(rest()) ?? t`${rest()} more` }, () => L().more?.(rest()) ?? `+${rest()}`) : null)) : null,
  h(Popover, {
    trigger, anchor: () => field, open: open as Signal<boolean>, placement: "bottom-start", flush: true, panelClass: "m-trs-panel", label: () => L().tree ?? t`Options`,
    panelProps: { ref: (el: HTMLElement) => { setStyle(el, { "--m-trs-w": `${field.getBoundingClientRect().width || 0}px` }); } },
    onOpenChange: (o: boolean) => { if (o) query.set(""); else tree = null; props.onOpenChange?.(o); },
  }, (_close: () => void) => panel()),
  () => (values().length && val(props.clearable) !== false && !locked(props)
    ? h(IconButton, { class: "m-trs-clear", size: "sm", variant: "ghost", label: () => L().clear ?? t`Clear`, icon: ownIcon(props.clearIcon, xIcon, "m-icon"), onClick: () => { set(multi ? [] : null); trigger.focus(); } })
    : null),
  props.name ? h("input", { type: "hidden", name: props.name, value: () => values().join(",") }) : null) as HTMLElement;
  queueMicrotask(() => { firstChips = false; });
  return field;
}
