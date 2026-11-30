// DesignLayers: the file's element tree, the same selection as the canvas. Each top-level JSX tree is a group named
// by the function it is written in (the default export first). A row shows the tag, its text or a key attribute,
// and where it sits (a .map(), an attribute slot); click selects (Shift / Ctrl add), drag reorders or nests (before /
// after / inside), the designer's keys work, ← → fold and unfold.
import { signal, computed, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { pointerDrag } from "../../../behaviors/drag/index.ts";
import { pathOf, textOf, isTextOnly, attrOf, literalOf, type JsxNode } from "../../../designer/jsx.ts";
import { within } from "../../../designer/edit.ts";
import { SectionLabel } from "../../typography/section-label/index.ts";
import { Empty } from "../../feedback/empty/index.ts";
import { designKey, type Designer } from "./designer.ts";

export interface DesignLayersProps {
  /** The designer (createDesigner). @tr Tasarımcı (createDesigner). */
  designer: Designer;
  /** Show the trees of other functions of the file too (default true; false: the default export only). @tr Dosyanın diğer işlevlerinin ağaçlarını da göster (varsayılan true; false: yalnız varsayılan dışa aktarım). */
  all?: MaybeFn<boolean | undefined>;
  /** Reorder and nest by dragging rows (default true). @tr Satırları sürükleyerek sırala ve iç içe koy (varsayılan true). */
  draggable?: MaybeFn<boolean | undefined>;
  /** Own row content: `(node) => node`. @tr Kendi satır içeriğin: `(node) => node`. */
  renderRow?: ((node: JsxNode) => unknown) | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: { region?: string; empty?: string; error?: (message: string) => string } | undefined;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

const KEY_ATTRS = ["title", "label", "id", "name", "href", "variant", "class"];
/** What a row says after the tag: the text, or the first telling attribute. */
const hintOf = (x: JsxNode): string => {
  if (isTextOnly(x)) return textOf(x);
  for (const k of KEY_ATTRS) { const v = literalOf(attrOf(x, k)); if (typeof v === "string" && v) return k === "class" ? `.${v.split(/\s+/)[0]}` : v; }
  return "";
};

/** `<DesignLayers designer={d} />`. */
export function DesignLayers(props: DesignLayersProps): Element {
  const d = props.designer;
  const closed = signal<ReadonlySet<string>>(new Set());
  const dropAt = signal<{ key: string; place: "before" | "after" | "inside" } | null>(null);
  const keyOf = (x: JsxNode): string => pathOf(untrack(d.doc), x).join(".");
  const selKeys = computed(() => new Set(d.selected().map((x) => pathOf(d.doc(), x).join("."))));
  const hoverKey = computed(() => d.hover()?.join(".") ?? "");
  const toggle = (k: string): void => { const s = new Set(untrack(closed)); if (s.has(k)) s.delete(k); else s.add(k); closed.set(s); };

  const rowDrag = (e: PointerEvent, node: JsxNode, list: HTMLElement): void => {
    if (e.button !== 0 || d.readonly || !node.parent || val(props.draggable) === false) return;
    pointerDrag(e, {
      threshold: 5,
      onStart: () => d.drag.set({ node }),
      onMove: (p) => {
        // the row under the pointer, and where in it
        const row = list.ownerDocument.elementFromPoint(p.clientX, p.clientY)?.closest<HTMLElement>(".m-dzl-row");
        const k = row?.dataset["key"];
        const target = k ? d.doc().all.find((x) => keyOf(x) === k) : undefined;
        if (!row || !target || within(target, node) || (target.slot && target.slot !== "")) { dropAt.set(null); d.drop.set(null); return; }
        const r = row.getBoundingClientRect(), f = (p.clientY - r.top) / (r.height || 1);
        const place = !target.parent ? "inside" : d.isContainer(target) ? (f < 0.28 ? "before" : f > 0.72 ? "after" : "inside") : f < 0.5 ? "before" : "after";
        dropAt.set({ key: k!, place }); d.drop.set({ target, place });
      },
      onEnd: (_p, cancelled) => {
        const at = untrack(d.drop);
        d.drag.set(null); d.drop.set(null); dropAt.set(null);
        if (!cancelled && at) d.commitDrop({ node }, at);
      },
    });
  };

  let listEl!: HTMLElement;
  const row = (x: JsxNode, depth: number): Element[] => {
    const k = keyOf(x), kids = x.items, open = !untrack(closed).has(k);
    const label = x.kind === "fragment" ? "<>" : x.name;
    const el = h("div", {
      class: () => cx("m-dzl-row", selKeys().has(k) && "is-sel", hoverKey() === k && "is-hover", dropAt()?.key === k && `is-drop-${dropAt()!.place}`),
      role: "treeitem", "data-key": k, "aria-level": String(depth + 1), "aria-selected": () => String(selKeys().has(k)),
      ...(kids.length ? { "aria-expanded": String(open) } : {}),
      tabindex: () => (selKeys().has(k) || (!selKeys().size && depth === 0) ? "0" : "-1"),
      onPointerenter: () => d.hover.set(pathOf(untrack(d.doc), x)),
      onPointerdown: (e: PointerEvent) => {
        if ((e.target as Element).closest(".m-dzl-fold")) return;
        if (e.shiftKey || e.ctrlKey || e.metaKey) d.select(x, { add: true }); else d.select(x);
        rowDrag(e, x, listEl);
      },
      onKeydown: (e: KeyboardEvent) => {
        if (e.key === "ArrowRight" && kids.length && !open) { e.preventDefault(); toggle(k); return; }
        if (e.key === "ArrowLeft" && kids.length && open) { e.preventDefault(); toggle(k); return; }
        if (designKey(d, e)) queueMicrotask(() => (listEl.querySelector<HTMLElement>(".m-dzl-row.is-sel"))?.focus({ preventScroll: false }));
      },
    },
    h("span", { class: "m-dzl-indent", "aria-hidden": "true", style: undefined, "data-depth": String(Math.min(depth, 12)) }),
    kids.length ? h("button", { type: "button", tabindex: "-1", class: cx("m-dzl-fold", open && "is-open"), "aria-label": open ? t`Collapse` : t`Expand`, onClick: () => toggle(k) }) : h("span", { class: "m-dzl-fold is-leaf", "aria-hidden": "true" }),
    props.renderRow ? props.renderRow(x) : [
      h("span", { class: cx("m-dzl-tag", /^[A-Z]/.test(x.name) ? "is-comp" : "is-html") }, label),
      x.slot && x.slot !== "expr" ? h("span", { class: "m-dzl-slot" }, x.slot) : x.slot === "expr" ? h("span", { class: "m-dzl-slot is-expr", title: t`Inside an expression (a list, a condition)` }, "{…}") : null,
      (() => { const hint = hintOf(x); return hint ? h("span", { class: "m-dzl-hint" }, hint) : null; })(),
    ]) as Element;
    return [el, ...(open ? kids.flatMap((c) => row(c, depth + 1)) : [])];
  };

  return h("div", { class: () => cx("m-dzl", val(props.class)), role: "region", "aria-label": () => props.labels?.region ?? t`Layers` },
    () => {
      const jd = d.doc(); closed();
      const err = jd.error ? h("p", { class: "m-dzl-error", role: "status" }, props.labels?.error?.(jd.error.message) ?? t`The file cannot be read past line ${jd.source.slice(0, jd.error.at).split("\n").length}: ${jd.error.message}`) : null;
      const roots = jd.roots.filter((r) => val(props.all) !== false || jd.owners.get(r) === jd.main);
      if (!roots.length) return [err, h(Empty, { size: "sm", title: props.labels?.empty ?? t`No markup in this file yet.` })];
      // group the roots by the function they are written in, the default export first
      const groups = new Map<string, JsxNode[]>();
      for (const r of roots) { const o = jd.owners.get(r) ?? ""; groups.set(o, [...(groups.get(o) ?? []), r]); }
      const names = [...groups.keys()].sort((a, b) => Number(b === jd.main) - Number(a === jd.main));
      return [err, h("div", { class: "m-dzl-tree", role: "tree", "aria-multiselectable": "true", "aria-label": () => props.labels?.region ?? t`Layers`, ref: (x: HTMLElement) => { listEl = x; } },
        names.map((n) => [
          names.length > 1 || n ? h(SectionLabel, { as: "h3", size: "md", class: "m-dzl-group" }, n ? (n === jd.main ? `${n} · ${t`page`}` : n) : t`File`) : null,
          ...groups.get(n)!.flatMap((r) => row(r, 0)),
        ]))];
    });
}
