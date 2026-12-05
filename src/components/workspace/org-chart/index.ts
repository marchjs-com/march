// OrgChart (march/workspace): a people tree — photo, name, title, how many report to them — drawn top-down or left to
// right on the shared tree layout (../tree-layout.ts) inside a ZoomPan (wheel / pinch zoom, drag pan, fit). Subtrees
// collapse and expand with the count badge or the arrow keys, and every node glides to its new place (../structure.ts,
// motion engine). Search highlights people and brings the first one into view; the selected person's chain of
// managers lights up. With `onMove`, people are re-parented: grab a photo and drop it on the new manager, or Ctrl+X on
// a person, arrows to the new manager, Enter. The chart never changes your data: `onMove(id, managerId)` reports it.
import "./org-chart.css";
import { signal, computed, effect, untrack, type Accessor } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { For } from "../../../dom/for.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, uid, isRtl, setStyle, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { fold } from "../../../core/text.ts";
import { pointerDrag } from "../../../behaviors/drag/index.ts";
import { dragGhost, type DragGhost } from "../../../behaviors/drag/ghost.ts";
import { withColor, type ColorToken } from "../../../theme/colors.ts";
import { ZoomPan, type ZoomPanApi } from "../../photo/zoom-pan/index.ts";
import { Avatar } from "../../social/avatar/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { Button } from "../../actions/button/index.ts";
import { SearchBox } from "../../forms/search-box/index.ts";
import { tidyTree, elbowPath, type PlacedNode, type TreeLayout } from "../tree-layout.ts";
import { glideLayout, reveal } from "../structure.ts";
import tr from "./tr.ts";

messages("tr", tr);

export { tidyTree, mindLayout, elbowPath, curvePath, nearestBox } from "../tree-layout.ts";
export type { TreeDirection, TreeSource, TreeLayoutOptions, MindLayoutOptions, PlacedNode, TreeLayout } from "../tree-layout.ts";

/** One person. */
export interface OrgPerson {
  id: string;
  name: string;
  /** Job title. */
  title?: string | undefined;
  /** Photo URL (initials otherwise). */
  avatar?: string | undefined;
  /** Team or department, shown under the title. */
  team?: string | undefined;
  /** Accent of the card (a theme token: "cat-3", "brand-blue" …). */
  color?: ColorToken | undefined;
  /** The people who report to them. */
  reports?: readonly OrgPerson[] | undefined;
}

/** What an own node renderer gets besides the person. */
export interface OrgNodeState {
  depth: number;
  /** Direct reports (shown or not). */
  reports: number;
  collapsed: boolean;
  selected: boolean;
  /** On the chain of managers of the selected person. */
  onPath: boolean;
  /** Matches the search. */
  matched: boolean;
}

/** Own texts. */
export interface OrgChartLabels {
  /** The tree's name (default "Organization chart"). */
  chart?: string | undefined;
  /** The search field (default "Find a person"). */
  search?: string | undefined;
  expandAll?: string | undefined;
  collapseAll?: string | undefined;
  /** The count badge's name (default "Show 4 reports" / "Hide reports"). */
  expand?: ((count: number) => string) | undefined;
  collapse?: string | undefined;
  /** Spoken after a node's name (default "4 reports"). */
  reports?: ((count: number) => string) | undefined;
  /** Search results (default "3 found" / "No one found"). */
  found?: ((count: number) => string) | undefined;
  /** Re-parenting, spoken. */
  picked?: ((name: string) => string) | undefined;
  moved?: ((name: string, manager: string) => string) | undefined;
  cancelled?: string | undefined;
  /** The grab handle (default "Drag to change the manager"). */
  grab?: string | undefined;
}

export interface OrgChartProps {
  /** The top person (or several tops), each with `reports`. @tr En üstteki kişi (ya da birkaç üst), her biri `reports` ile. */
  data: MaybeFn<OrgPerson | readonly OrgPerson[]>;
  /** "down" (default: top-down) or "right" (left to right; mirrored in RTL). @tr "down" (varsayılan: yukarıdan aşağı) ya da "right" (soldan sağa; RTL'de aynalanır). */
  direction?: MaybeFn<"down" | "right" | undefined>;
  /** Ids whose reports are hidden; with `setCollapsed` (`bind:collapsed`) it is controlled. @tr Altındakileri gizli olan kimlikler; `setCollapsed` ile (`bind:collapsed`) denetimli olur. */
  collapsed?: MaybeFn<readonly string[] | undefined>;
  /** Writes the collapsed ids back (`bind:collapsed`). @tr Kapalı kimlikleri geri yazar (`bind:collapsed`). */
  setCollapsed?: ((ids: string[]) => void) | undefined;
  /** At first show this many levels below the top (default: all). @tr Başta en üstün altında bu kadar düzey gösterir (varsayılan: hepsi). */
  depth?: number | undefined;
  /** The selected person's id; with `setSelected` (`bind:selected`) it is controlled. @tr Seçili kişinin kimliği; `setSelected` ile (`bind:selected`) denetimli olur. */
  selected?: MaybeFn<string | null | undefined>;
  /** Writes the selection back (`bind:selected`). @tr Seçimi geri yazar (`bind:selected`). */
  setSelected?: ((id: string | null) => void) | undefined;
  /** Called when a person is chosen (click, Enter, Space). @tr Bir kişi seçilince çağrılır (tıklama, Enter, Boşluk). */
  onSelect?: Handler<[person: OrgPerson]> | undefined;
  /** Enables re-parenting: called with the person and their new manager; change your data there. @tr Yönetici değiştirmeyi açar: kişi ve yeni yöneticisiyle çağrılır; verini orada değiştir. */
  onMove?: Handler<[id: string, managerId: string]> | undefined;
  /** Own node content (the card stays: position, focus, selection). @tr Kendi düğüm içeriğin (kart kalır: konum, odak, seçim). */
  node?: ((person: OrgPerson, state: OrgNodeState) => unknown) | undefined;
  /** Card size in px (default [216, 72]). @tr Kart boyutu, px (varsayılan [216, 72]). */
  nodeSize?: readonly [number, number] | undefined;
  /** Px between colleagues (default 20). @tr İş arkadaşları arası boşluk, px (varsayılan 20). */
  gap?: number | undefined;
  /** Px between levels (default 56). @tr Düzeyler arası boşluk, px (varsayılan 56). */
  levelGap?: number | undefined;
  /** The count badge that shows / hides reports (default true). @tr Altındakileri gösteren / gizleyen sayı rozeti (varsayılan true). */
  counts?: boolean | undefined;
  /** The search field and expand / collapse all (default true). @tr Arama alanı ve hepsini aç / kapat (varsayılan true). */
  toolbar?: boolean | undefined;
  /** The zoom bar (default true). @tr Yakınlaştırma çubuğu (varsayılan true). */
  controls?: boolean | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: OrgChartLabels | undefined;
  /** false (or reduced motion): nodes jump instead of gliding. @tr false (ya da azaltılmış hareket): düğümler kaymak yerine atlar. */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

const kids = (p: OrgPerson): readonly OrgPerson[] => p.reports ?? [];

/** `<OrgChart data={ceo} bind:selected={$who} onMove={(id, to) => $data = moveTo($data, id, to)} />` */
export function OrgChart(props: OrgChartProps): Element {
  const id = uid("m-orgc");
  const L = (): OrgChartLabels => props.labels ?? {};
  const roots = computed((): readonly OrgPerson[] => { const d = val(props.data); return Array.isArray(d) ? d : d ? [d as OrgPerson] : []; });
  // the whole tree, shown or not: parent and person by id
  const index = computed(() => {
    const parent = new Map<string, string | null>(), person = new Map<string, OrgPerson>(), depth = new Map<string, number>();
    const walk = (p: OrgPerson, up: string | null, d: number): void => {
      if (person.has(p.id)) return;
      person.set(p.id, p); parent.set(p.id, up); depth.set(p.id, d);
      for (const c of kids(p)) walk(c, p.id, d + 1);
    };
    for (const r of roots()) walk(r, null, 0);
    return { parent, person, depth };
  });
  const up = (k: string): string[] => { const out: string[] = []; for (let p = index().parent.get(k) ?? null; p; p = index().parent.get(p) ?? null) out.push(p); return out; };

  // STATE collapsed (bound or own): `depth` closes the levels below it at first
  const own = signal<string[]>(untrack(() => props.depth == null ? [] : [...index().person.values()].filter((p) => kids(p).length && (index().depth.get(p.id) ?? 0) >= (props.depth as number)).map((p) => p.id)));
  const closed = computed(() => new Set(props.setCollapsed ? val(props.collapsed) ?? [] : own()));
  if (!props.setCollapsed && props.collapsed !== undefined) effect(() => { const v = val(props.collapsed); untrack(() => own.set([...(v ?? [])])); });
  const setClosed = (next: Set<string>): void => { const a = [...next]; if (props.setCollapsed) props.setCollapsed(a); else own.set(a); };
  const toggle = (k: string, open?: boolean): void => {
    const s = new Set(untrack(closed)), on = open ?? s.has(k);
    if (on) s.delete(k); else s.add(k);
    setClosed(s);
  };

  // STATE selection (bound or own), the path to it
  const ownSel = signal<string | null>(null);
  const sel = (): string | null => (props.setSelected ? val(props.selected) ?? null : ownSel());
  if (!props.setSelected && props.selected !== undefined) effect(() => { const v = val(props.selected) ?? null; untrack(() => ownSel.set(v)); });
  const path = computed(() => { const s = sel(); return new Set(s ? [s, ...up(s)] : []); });
  const choose = (k: string): void => {
    if (props.setSelected) props.setSelected(k); else ownSel.set(k);
    const p = untrack(index).person.get(k);
    if (p) props.onSelect?.(p);
  };

  // RTL is read once the chart is in the page
  const rtl = signal(false);
  const size = (): readonly [number, number] => props.nodeSize ?? [216, 72];
  const dir = (): "down" | "right" => val(props.direction) ?? "down";
  const layout: Accessor<TreeLayout<OrgPerson>> = computed(() => tidyTree(roots(), { key: (p) => p.id, children: kids, size }, {
    direction: dir(), gap: props.gap ?? 20, levelGap: props.levelGap ?? 56, collapsed: (k) => closed().has(k), rtl: rtl(), padding: 32,
  }));
  const glide = glideLayout(layout, () => val(props.motion));

  // STATE focus (one tab stop), search, moving
  const active = signal<string | null>(null);
  const focusKey = (): string | null => { const a = active(), l = layout(); return a && l.byKey.has(a) ? a : sel() && l.byKey.has(sel() as string) ? sel() : l.nodes[0]?.key ?? null; };
  const query = signal("");
  const matches = computed(() => {
    const q = fold(query().trim());
    if (!q) return [] as string[];
    return [...index().person.values()].filter((p) => fold(`${p.name} ${p.title ?? ""} ${p.team ?? ""}`).includes(q)).map((p) => p.id);
  });
  const matchSet = computed(() => new Set(matches()));
  const moving = signal<string | null>(null), dropOn = signal<string | null>(null);
  const said = signal("");
  const say = (s: string): void => { said.set(""); queueMicrotask(() => said.set(s)); };

  let api: ZoomPanApi | null = null, view: HTMLElement | null = null, root!: HTMLElement;
  const nodeEl = (k: string): HTMLElement | null => root.querySelector<HTMLElement>(`[data-key="${(globalThis.CSS?.escape?.(k) ?? k)}"]`);
  /** Show and focus a person: open their managers, then (once laid out) pan them into view. */
  const goTo = (k: string, o: { focus?: boolean; center?: boolean } = {}): void => {
    const s = new Set(untrack(closed));
    let changed = false;
    for (const a of up(k)) if (s.delete(a)) changed = true;
    if (changed) setClosed(s);
    active.set(k);
    queueMicrotask(() => {
      const el = nodeEl(k);
      if (o.focus !== false) el?.focus({ preventScroll: true });
      // after the glide settles the node is where the layout says
      setTimeout(() => reveal(view, nodeEl(k), api, o.center), changed && !untrack(() => val(props.motion) === false) ? 440 : 0);
    });
  };
  const nameOf = (k: string | null): string => (k ? untrack(index).person.get(k)?.name ?? "" : "");
  const canDrop = (who: string, to: string): boolean => who !== to && !up(to).includes(who) && untrack(index).parent.get(who) !== to;
  const drop = (to: string | null): void => {
    const who = untrack(moving);
    moving.set(null); dropOn.set(null);
    if (!who) return;
    if (!to || !canDrop(who, to)) { say(L().cancelled ?? t`Move cancelled.`); return; }
    props.onMove?.(who, to);
    say(L().moved?.(nameOf(who), nameOf(to)) ?? t`${nameOf(who)} now reports to ${nameOf(to)}.`);
    queueMicrotask(() => goTo(who));
  };

  // keyboard: the tree pattern in drawing order (Up / Down), Right opens or goes to the first report, Left closes or
  // goes to the manager (both mirrored in RTL); Enter / Space select (or drop a person being moved)
  const onKey = (e: KeyboardEvent, k: string): void => {
    const l = untrack(layout), list = l.nodes, at = list.findIndex((n) => n.key === k), n = list[at];
    if (!n) return;
    const r = untrack(rtl), inward = r ? "ArrowLeft" : "ArrowRight", outward = r ? "ArrowRight" : "ArrowLeft";
    let next: string | null | undefined;
    if ((e.ctrlKey || e.metaKey) && (e.key === "x" || e.key === "X") && props.onMove) { e.preventDefault(); moving.set(k); say(L().picked?.(n.node.name) ?? t`Moving ${n.node.name}. Go to the new manager and press Enter, or Escape to cancel.`); return; }
    switch (e.key) {
      case "ArrowDown": next = list[at + 1]?.key; break;
      case "ArrowUp": next = list[at - 1]?.key; break;
      case "Home": next = list[0]?.key; break;
      case "End": next = list[list.length - 1]?.key; break;
      case inward: if (n.branch && n.collapsed) { toggle(k, true); e.preventDefault(); return; } next = list.find((x) => x.parent === k)?.key; break;
      case outward: if (n.branch && !n.collapsed) { toggle(k, false); e.preventDefault(); return; } next = n.parent; break;
      case "Enter": case " ": e.preventDefault(); if (untrack(moving)) drop(k); else choose(k); return;
      case "Escape": if (untrack(moving)) { e.preventDefault(); drop(null); } return;
      case "*": e.preventDefault(); { const s = new Set(untrack(closed)); for (const x of list) if (x.parent === n.parent) s.delete(x.key); setClosed(s); } return;
      default: return;
    }
    e.preventDefault();
    if (next) { goTo(next); if (untrack(moving)) dropOn.set(canDrop(untrack(moving) as string, next) ? next : null); }
  };

  // DRAG re-parent: the photo is the grip (its press never pans the view)
  const grab = (e: PointerEvent, k: string): void => {
    if (!props.onMove || e.button > 0) return;
    e.stopPropagation();
    let ghost: DragGhost | null = null;
    const card = nodeEl(k);
    pointerDrag(e, {
      onStart: (p) => {
        moving.set(k);
        if (!card) return;
        const r = card.getBoundingClientRect(), copy = card.cloneNode(true) as HTMLElement;
        copy.classList.add("m-orgc-ghost");
        setStyle(copy, { width: `${r.width}px`, height: `${r.height}px`, transform: null });
        ghost = dragGhost(copy, { offset: { x: r.left - p.clientX, y: r.top - p.clientY }, motion: val(props.motion) });
      },
      onMove: (p) => {
        ghost?.move(p.clientX, p.clientY);
        const over = root.ownerDocument.elementFromPoint?.(p.clientX, p.clientY)?.closest<HTMLElement>(".m-orgc-node");
        const to = over && root.contains(over) ? over.getAttribute("data-key") : null;
        dropOn.set(to && canDrop(k, to) ? to : null);
      },
      onEnd: (_p, cancelled) => { ghost?.close(); ghost = null; drop(cancelled ? null : untrack(dropOn)); },
    });
  };

  const count = (p: OrgPerson): number => kids(p).length;
  const content = (n: Accessor<PlacedNode<OrgPerson>>, k: string): unknown => {
    const p = (): OrgPerson => n().node;
    const state = (): OrgNodeState => ({ depth: n().depth, reports: count(p()), collapsed: n().collapsed, selected: sel() === k, onPath: path().has(k), matched: matchSet().has(k) });
    const badge = (): unknown => (props.counts === false || !count(p()) ? null : h(Badge, {
      class: "m-orgc-count", count: () => count(p()), max: 999, tone: () => (n().collapsed ? "primary" : "neutral"), pressed: () => !n().collapsed,
      ariaLabel: () => (n().collapsed ? L().expand?.(count(p())) ?? t`Show ${count(p())} reports` : L().collapse ?? t`Hide reports`),
      onClick: (e: MouseEvent) => { e.stopPropagation(); toggle(k); },
    }));
    if (props.node) return [() => props.node?.(p(), state()), badge];
    return [
      h("span", {
        class: () => cx("m-orgc-photo", props.onMove && "is-grip"), title: () => (props.onMove ? L().grab ?? t`Drag to change the manager` : null),
        onPointerDown: (e: PointerEvent) => grab(e, k),
      }, h(Avatar, { name: () => p().name, src: () => p().avatar, size: "md", decorative: true })),
      h("span", { class: "m-orgc-text" },
        h("strong", { class: "m-orgc-name" }, () => p().name),
        () => (p().title ? h("span", { class: "m-orgc-title" }, p().title) : null),
        () => (p().team ? h("span", { class: "m-orgc-team" }, p().team) : null)),
      badge,
    ];
  };

  const row = (n: Accessor<PlacedNode<OrgPerson>>): Element => {
    const k = untrack(n).key;
    const el = h("div", {
      class: () => cx("m-orgc-node", sel() === k && "is-selected", path().has(k) && sel() !== k && "is-path", matchSet().has(k) && "is-match",
        moving() === k && "is-moving", dropOn() === k && "is-drop", n().collapsed && "is-collapsed"),
      role: "treeitem", id: `${id}-${k}`, "data-key": k, tabindex: () => (focusKey() === k ? "0" : "-1"),
      "aria-level": () => String(n().depth + 1), "aria-posinset": () => String(n().pos), "aria-setsize": () => String(n().of),
      "aria-expanded": () => (n().branch ? String(!n().collapsed) : null), "aria-selected": () => String(sel() === k),
      "aria-label": () => { const p = n().node, c = count(p); return [p.name, p.title, p.team, c ? L().reports?.(c) ?? t`${c} reports` : ""].filter(Boolean).join(", "); },
      onClick: () => { if (untrack(moving)) { drop(k); return; } active.set(k); choose(k); el.focus({ preventScroll: true }); },
      onKeyDown: (e: KeyboardEvent) => onKey(e, k),
      onFocusIn: () => active.set(k),
    }, content(n, k)) as HTMLElement;
    withColor(el, () => n().node.color);
    // the card's place this frame (glides on layout changes); buttons inside stay out of the tab order (arrows do it)
    effect(() => { const b = glide.box(k); if (b) setStyle(el, { transform: `translate(${b.x}px, ${b.y}px)`, width: `${b.w}px`, height: `${b.h}px`, opacity: b.alpha < 1 ? String(b.alpha) : null }); });
    queueMicrotask(() => { for (const b of el.querySelectorAll<HTMLElement>("button, a[href]")) b.tabIndex = -1; });
    return el;
  };
  const link = (n: Accessor<PlacedNode<OrgPerson>>): Element => {
    const k = untrack(n).key;
    return h("path", {
      class: () => cx("m-orgc-link", path().has(k) && n().parent && path().has(n().parent as string) && "is-path"),
      d: () => { const a = glide.box(n().parent as string), b = glide.box(k); return a && b ? elbowPath(a, b, dir() === "right" ? "right" : "down", 10) : ""; },
      opacity: () => { const b = glide.box(k); return b && b.alpha < 1 ? String(b.alpha) : null; },
    }) as Element;
  };

  const linked = computed(() => layout().nodes.filter((n) => n.parent));
  const canvas = h("div", { class: "m-orgc-canvas", style: () => ({ width: `${layout().width}px`, height: `${layout().height}px` }) },
    h("svg", { class: "m-orgc-links", "aria-hidden": "true", width: () => layout().width, height: () => layout().height }, h(For, { each: linked, key: "key", children: link })),
    h("div", { class: "m-orgc-nodes", role: "tree", "aria-label": () => L().chart ?? t`Organization chart`, "aria-multiselectable": "false" },
      h(For, { each: () => layout().nodes, key: "key", children: row })));

  const tools = props.toolbar === false ? null : h("div", { class: "m-orgc-bar" },
    h(SearchBox, {
      class: "m-orgc-search", size: "sm", value: query, setValue: (v: string) => query.set(v), label: () => L().search ?? t`Find a person`, placeholder: () => L().search ?? t`Find a person`, debounce: 200,
      onSearch: (q: string) => { query.set(q); const m = untrack(matches); if (q.trim()) say(m.length ? L().found?.(m.length) ?? t`${m.length} found` : L().found?.(0) ?? t`No one found`); if (m[0]) goTo(m[0], { focus: false, center: true }); },
      onEnter: () => { const m = untrack(matches); if (!m.length) return; const i = m.indexOf(untrack(active) ?? ""); goTo(m[(i + 1) % m.length] as string, { focus: false, center: true }); },
    }),
    () => (query().trim() ? h("span", { class: "m-orgc-found", "aria-hidden": "true" }, matches().length ? L().found?.(matches().length) ?? t`${matches().length} found` : L().found?.(0) ?? t`No one found`) : null),
    h("span", { class: "m-orgc-gap" }),
    h(Button, { size: "sm", variant: "ghost", onClick: () => setClosed(new Set()) }, () => L().expandAll ?? t`Expand all`),
    h(Button, { size: "sm", variant: "ghost", onClick: () => setClosed(new Set(untrack(layout).nodes.length ? [...untrack(index).person.values()].filter((p) => kids(p).length && untrack(index).parent.get(p.id)).map((p) => p.id) : [])) }, () => L().collapseAll ?? t`Collapse all`));

  root = h("div", { class: () => cx("m-orgc", `m-orgc-${dir()}`, moving() && "is-moving", val(props.class)) },
    tools,
    h(ZoomPan, {
      class: "m-orgc-view", contentWidth: () => layout().width, contentHeight: () => layout().height, pixelGrid: false, max: 3,
      controls: props.controls === false ? false : ["out", "percent", "in", "fit"], motion: () => val(props.motion) !== false && val(props.motion) !== "none",
      labels: { view: L().chart ?? t`Organization chart` }, api: (a: ZoomPanApi) => { api = a; view = root.querySelector(".m-zp-view"); },
    }, canvas),
    h("p", { class: "m-sr-only", role: "status", "aria-live": "polite" }, said)) as HTMLElement;
  queueMicrotask(() => rtl.set(isRtl(root)));
  return root;
}
