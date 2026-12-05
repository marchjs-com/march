// FamilyTree (march/workspace): generations top-down on the shared tree layout. A family is a person and their
// partners side by side (joined by a line); their children hang below the couple. Each card shows a photo or
// initials, the name and the years (born – died). Choosing a person lights up their line: ancestors above and
// descendants below. Branches fold with the count badge or the arrow keys and every card glides on the motion engine;
// the whole tree sits in a ZoomPan (zoom, pan, fit) and a chosen person is brought into view.
import "./family-tree.css";
import { signal, computed, effect, untrack, type Accessor } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { For } from "../../../dom/for.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, uid, isRtl, setStyle, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { withColor, type ColorToken } from "../../../theme/colors.ts";
import { ZoomPan, type ZoomPanApi } from "../../photo/zoom-pan/index.ts";
import { Avatar } from "../../social/avatar/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { tidyTree, elbowPath, type PlacedNode, type TreeLayout } from "../tree-layout.ts";
import { glideLayout, reveal } from "../structure.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A partner of a person (drawn beside them). */
export interface FamilyPartner {
  id: string;
  name: string;
  born?: number | string | undefined;
  died?: number | string | undefined;
  avatar?: string | undefined;
  color?: ColorToken | undefined;
}
/** One person, their partners and their children. */
export interface FamilyPerson extends FamilyPartner {
  partners?: readonly FamilyPartner[] | undefined;
  children?: readonly FamilyPerson[] | undefined;
}

/** Own texts. */
export interface FamilyTreeLabels {
  /** The tree's name (default "Family tree"). */
  tree?: string | undefined;
  /** Spoken years (default "born 1950, died 2010"). */
  years?: ((born: string | undefined, died: string | undefined) => string) | undefined;
  /** A partner's role, spoken (default "partner of Ali"). */
  partnerOf?: ((name: string) => string) | undefined;
  /** The count badge (default "Show 3 children" / "Hide children"). */
  expand?: ((count: number) => string) | undefined;
  collapse?: string | undefined;
}

export interface FamilyTreeProps {
  /** The oldest generation (one person or several), each with `partners` and `children`. @tr En eski kuşak (bir ya da birkaç kişi), her biri `partners` ve `children` ile. */
  data: MaybeFn<FamilyPerson | readonly FamilyPerson[]>;
  /** The chosen person's id; with `setSelected` (`bind:selected`) it is controlled. @tr Seçili kişinin kimliği; `setSelected` ile (`bind:selected`) denetimli olur. */
  selected?: MaybeFn<string | null | undefined>;
  /** Writes the choice back (`bind:selected`). @tr Seçimi geri yazar (`bind:selected`). */
  setSelected?: ((id: string | null) => void) | undefined;
  /** Called when a person is chosen. @tr Bir kişi seçilince çağrılır. */
  onSelect?: Handler<[person: FamilyPartner]> | undefined;
  /** Bring this person into view (centred) whenever it changes. @tr Bu kişiyi her değiştiğinde görünüme getirir (ortalar). */
  focus?: MaybeFn<string | null | undefined>;
  /** Own card content. @tr Kendi kart içeriğin. */
  person?: ((p: FamilyPartner, state: { generation: number; partner: boolean; selected: boolean; lineage: boolean }) => unknown) | undefined;
  /** Card size in px (default [168, 64]). @tr Kart boyutu, px (varsayılan [168, 64]). */
  cardSize?: readonly [number, number] | undefined;
  /** The count badge that folds a family's children (default true). @tr Bir ailenin çocuklarını katlayan sayı rozeti (varsayılan true). */
  counts?: boolean | undefined;
  /** The zoom bar (default true). @tr Yakınlaştırma çubuğu (varsayılan true). */
  controls?: boolean | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: FamilyTreeLabels | undefined;
  /** false (or reduced motion): cards jump instead of gliding. @tr false (ya da azaltılmış hareket): kartlar kaymak yerine atlar. */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

const GAP = 12;
const kidsOf = (p: FamilyPerson): readonly FamilyPerson[] => p.children ?? [];
const membersOf = (p: FamilyPerson): FamilyPartner[] => [p, ...(p.partners ?? [])];
const str = (v: number | string | undefined): string | undefined => (v == null || v === "" ? undefined : String(v));

/** `<FamilyTree data={grandparents} bind:selected={$who} />` */
export function FamilyTree(props: FamilyTreeProps): Element {
  const id = uid("m-fam");
  const L = (): FamilyTreeLabels => props.labels ?? {};
  const card = (): readonly [number, number] => props.cardSize ?? [168, 64];
  const roots = computed((): readonly FamilyPerson[] => { const d = val(props.data); return Array.isArray(d) ? d : d ? [d as FamilyPerson] : []; });
  // every person → their family (a unit), the unit's parent unit, and its generation
  const index = computed(() => {
    const unit = new Map<string, string>(), parent = new Map<string, string | null>(), person = new Map<string, FamilyPartner>(), gen = new Map<string, number>();
    const walk = (f: FamilyPerson, up: string | null, g: number): void => {
      if (parent.has(f.id)) return;
      parent.set(f.id, up); gen.set(f.id, g);
      for (const m of membersOf(f)) { unit.set(m.id, f.id); person.set(m.id, m); }
      for (const c of kidsOf(f)) walk(c, f.id, g + 1);
    };
    for (const r of roots()) walk(r, null, 0);
    return { unit, parent, person, gen };
  });
  const closed = signal<Set<string>>(new Set());
  const toggle = (k: string, open?: boolean): void => { const s = new Set(untrack(closed)); if (open ?? s.has(k)) s.delete(k); else s.add(k); closed.set(s); };

  const ownSel = signal<string | null>(null);
  const sel = (): string | null => (props.setSelected ? val(props.selected) ?? null : ownSel());
  if (!props.setSelected && props.selected !== undefined) effect(() => { const v = val(props.selected) ?? null; untrack(() => ownSel.set(v)); });
  // the chosen person's line: their family's ancestors and every descendant family
  const lineage = computed(() => {
    const s = sel(), out = new Set<string>();
    if (!s) return out;
    const ix = index(), u = ix.unit.get(s);
    if (!u) return out;
    for (let p: string | null = u; p; p = ix.parent.get(p) ?? null) out.add(p);
    const down = (f: FamilyPerson): void => { out.add(f.id); kidsOf(f).forEach(down); };
    const find = (list: readonly FamilyPerson[]): FamilyPerson | undefined => { for (const f of list) { if (f.id === u) return f; const r = find(kidsOf(f)); if (r) return r; } return undefined; };
    const fu = find(roots());
    if (fu) down(fu);
    return out;
  });

  const rtl = signal(false);
  const layout: Accessor<TreeLayout<FamilyPerson>> = computed(() => {
    const [w, hh] = card();
    return tidyTree(roots(), { key: (f) => f.id, children: kidsOf, size: (f) => [membersOf(f).length * w + (membersOf(f).length - 1) * GAP, hh] },
      { direction: "down", gap: 28, levelGap: 56, collapsed: (k) => closed().has(k), rtl: rtl(), padding: 32 });
  });
  const glide = glideLayout(layout, () => val(props.motion));
  // the people in reading order (keyboard): each family's members from the inline start (the layout mirrors in RTL)
  const people = computed(() => layout().nodes.flatMap((n) => membersOf(n.node)));

  const active = signal<string | null>(null);
  const focusKey = (): string | null => { const a = active(), ix = index(); return a && layout().byKey.has(ix.unit.get(a) ?? "") ? a : people()[0]?.id ?? null; };
  let api: ZoomPanApi | null = null, view: HTMLElement | null = null, root!: HTMLElement;
  const cardEl = (k: string): HTMLElement | null => root.querySelector<HTMLElement>(`[data-key="${globalThis.CSS?.escape?.(k) ?? k}"]`);
  const goTo = (k: string, center = false): void => {
    active.set(k);
    queueMicrotask(() => { const el = cardEl(k); if (!center) el?.focus({ preventScroll: true }); reveal(view, el, api, center); });
  };
  const choose = (k: string): void => {
    if (props.setSelected) props.setSelected(k); else ownSel.set(k);
    const p = untrack(index).person.get(k);
    if (p) props.onSelect?.(p);
  };
  effect(() => { const f = val(props.focus); if (f) untrack(() => { const ix = index(); const s = new Set(closed()); let ch = false; for (let p = ix.parent.get(ix.unit.get(f) ?? "") ?? null; p; p = ix.parent.get(p) ?? null) if (s.delete(p)) ch = true; if (ch) closed.set(s); setTimeout(() => goTo(f, true), ch ? 440 : 0); }); });

  const onKey = (e: KeyboardEvent, k: string): void => {
    const list = untrack(people), at = list.findIndex((p) => p.id === k), ix = untrack(index), u = ix.unit.get(k) ?? "", n = untrack(layout).byKey.get(u);
    if (!n) return;
    const r = untrack(rtl), inward = r ? "ArrowLeft" : "ArrowRight", outward = r ? "ArrowRight" : "ArrowLeft";
    let next: string | null | undefined;
    switch (e.key) {
      case "ArrowDown": { const child = untrack(layout).nodes.find((x) => x.parent === u); if (n.collapsed) { toggle(u, true); e.preventDefault(); return; } next = child?.key; break; }
      case "ArrowUp": next = n.parent; break;
      case inward: next = list[at + 1]?.id; break;
      case outward: next = list[at - 1]?.id; break;
      case "Home": next = list[0]?.id; break;
      case "End": next = list[list.length - 1]?.id; break;
      case "Enter": case " ": e.preventDefault(); choose(k); return;
      case "-": if (n.branch && !n.collapsed) { e.preventDefault(); toggle(u, false); } return;
      case "+": if (n.collapsed) { e.preventDefault(); toggle(u, true); } return;
      default: return;
    }
    e.preventDefault();
    if (next) goTo(next);
  };

  const yearsText = (p: FamilyPartner): string => { const b = str(p.born), d = str(p.died); return b || d ? `${b ?? "?"} – ${d ?? ""}`.trim() : ""; };
  const spoken = (p: FamilyPartner, partnerOf: string | null): string => {
    const b = str(p.born), d = str(p.died);
    const y = b || d ? L().years?.(b, d) ?? (d ? t`born ${b ?? "?"}, died ${d}` : t`born ${b}`) : "";
    return [p.name, y, partnerOf ? L().partnerOf?.(partnerOf) ?? t`partner of ${partnerOf}` : ""].filter(Boolean).join(", ");
  };

  const unitRow = (n: Accessor<PlacedNode<FamilyPerson>>): Element => {
    const k = untrack(n).key;
    const [w] = untrack(card);
    const members = (): FamilyPartner[] => membersOf(n().node);
    const el = h("div", { class: () => cx("m-fam-unit", lineage().has(k) && "is-lineage", n().collapsed && "is-collapsed") },
      () => (members().length > 1 ? h("span", { class: "m-fam-join", "aria-hidden": "true" }) : null),
      () => members().map((p, i) => {
        const partner = p.id !== n().node.id;
        const c = h("div", {
          class: () => cx("m-fam-card", partner && "is-partner", sel() === p.id && "is-selected", lineage().has(k) && !partner && "is-lineage"),
          role: "treeitem", id: `${id}-${p.id}`, "data-key": p.id, tabindex: () => (focusKey() === p.id ? "0" : "-1"),
          "aria-level": () => String(n().depth + 1), "aria-selected": () => String(sel() === p.id),
          "aria-expanded": () => (!partner && n().branch ? String(!n().collapsed) : null),
          "aria-label": () => spoken(p, partner ? n().node.name : null),
          style: { width: `${w}px`, "inset-inline-start": `${i * (w + GAP)}px` },
          onClick: () => { active.set(p.id); choose(p.id); c.focus({ preventScroll: true }); },
          onKeyDown: (e: KeyboardEvent) => onKey(e, p.id),
          onFocusIn: () => active.set(p.id),
        }, props.person ? () => props.person?.(p, { generation: untrack(n).depth, partner, selected: sel() === p.id, lineage: lineage().has(k) })
          : [h(Avatar, { name: p.name, src: p.avatar, size: "sm", decorative: true }),
            h("span", { class: "m-fam-text" }, h("strong", { class: "m-fam-name" }, p.name), yearsText(p) ? h("span", { class: "m-fam-years" }, yearsText(p)) : null)]) as HTMLElement;
        withColor(c, p.color);
        return c;
      }),
      () => (props.counts === false || !kidsOf(n().node).length ? null : h(Badge, {
        class: "m-fam-count", count: () => kidsOf(n().node).length, tone: () => (n().collapsed ? "primary" : "neutral"), pressed: () => !n().collapsed,
        ariaLabel: () => (n().collapsed ? L().expand?.(kidsOf(n().node).length) ?? t`Show ${kidsOf(n().node).length} children` : L().collapse ?? t`Hide children`),
        onClick: (e: MouseEvent) => { e.stopPropagation(); toggle(k); },
      }))) as HTMLElement;
    effect(() => { const b = glide.box(k); if (b) setStyle(el, { transform: `translate(${b.x}px, ${b.y}px)`, width: `${b.w}px`, height: `${b.h}px`, opacity: b.alpha < 1 ? String(b.alpha) : null }); });
    queueMicrotask(() => { for (const b of el.querySelectorAll<HTMLElement>("button")) b.tabIndex = -1; });
    return el;
  };
  const link = (n: Accessor<PlacedNode<FamilyPerson>>): Element => {
    const k = untrack(n).key;
    return h("path", {
      class: () => cx("m-fam-link", lineage().has(k) && lineage().has(n().parent as string) && "is-lineage"),
      d: () => { const a = glide.box(n().parent as string), b = glide.box(k); return a && b ? elbowPath(a, b, "down", 10) : ""; },
      opacity: () => { const b = glide.box(k); return b && b.alpha < 1 ? String(b.alpha) : null; },
    }) as Element;
  };

  const linked = computed(() => layout().nodes.filter((n) => n.parent));
  const canvas = h("div", { class: "m-fam-canvas", style: () => ({ width: `${layout().width}px`, height: `${layout().height}px` }) },
    h("svg", { class: "m-fam-links", "aria-hidden": "true", width: () => layout().width, height: () => layout().height }, h(For, { each: linked, key: "key", children: link })),
    h("div", { class: "m-fam-units", role: "tree", "aria-label": () => L().tree ?? t`Family tree` }, h(For, { each: () => layout().nodes, key: "key", children: unitRow })));
  root = h("div", { class: () => cx("m-fam", val(props.class)) },
    h(ZoomPan, {
      class: "m-fam-view", contentWidth: () => layout().width, contentHeight: () => layout().height, pixelGrid: false, max: 3,
      controls: props.controls === false ? false : ["out", "percent", "in", "fit"], motion: () => val(props.motion) !== false && val(props.motion) !== "none",
      labels: { view: L().tree ?? t`Family tree` }, api: (a: ZoomPanApi) => { api = a; view = root.querySelector(".m-zp-view"); },
    }, canvas)) as HTMLElement;
  queueMicrotask(() => rtl.set(isRtl(root)));
  return root;
}
