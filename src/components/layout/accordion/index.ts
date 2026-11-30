// Accordion (march/ui).
import "./accordion.css";
import { signal } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { val, cx, uid, type ClassProp } from "../../../ui/util.ts";
import { Chevron } from "../../actions/chevron/index.ts";
import { PlainListRow } from "../../data/list-row/core.ts";
import { roving } from "../../../ui/focus.ts";
import { type ColorToken } from "../../../theme/colors.ts";
import type { Handler } from "../../../core/util.ts";

export interface AccordionItem { id?: string; title: unknown; subtitle?: unknown; icon?: unknown; content: unknown; disabled?: boolean }
export interface AccordionProps {
  /** The sections: `{ id?, title, subtitle?, icon?, content, disabled? }` each. @tr Bölümler: her biri `{ id?, title, subtitle?, icon?, content, disabled? }`. */
  items: readonly AccordionItem[];
  /** Several sections may be open at once (default false). @tr Aynı anda birden çok bölüm açık olabilir (varsayılan false). */
  multiple?: boolean;
  /** Sections open at first, by `id` or index (default none). @tr Başta açık olan bölümler, `id` ya da sıra numarasıyla (varsayılan: hiçbiri). */
  open?: readonly (string | number)[];
  /** The look: "separated" (default) or "contained". @tr Görünüm: "separated" (varsayılan) ya da "contained". */
  variant?: "separated" | "contained";
  /** The arrow at the end of a header: true (default), false, an icon / text, or `(open, item) => node` (open is live). @tr Başlığın sonundaki ok: true (varsayılan), false, bir ikon / metin ya da `(open, item) => node` (open canlıdır). */
  chevron?: boolean | unknown | ((open: () => boolean, item: AccordionItem) => unknown);
  /** false: panels open and close at once, the arrow does not turn (default true). @tr false: bölümler hemen açılıp kapanır, ok dönmez (varsayılan true). */
  animated?: boolean;
  /** Called when a section opens or closes. @tr Bir bölüm açıldığında ya da kapandığında çağrılır. */
  onToggle?: Handler<[key: string | number, open: boolean]> | undefined;
  /** Extra class on the root (`.m-accordion`). @tr Köke (`.m-accordion`) eklenen sınıf. */
  class?: ClassProp;
}
/**
 * Stacked sections, each with a header button that opens or closes its body: one open at a time by default, several
 * with `multiple`. The body opens with an animated height and ↑ ↓ Home End move between headers. For FAQs, product
 * details and groups of optional settings.
 */
export function Accordion(props: AccordionProps): Element {
  const keyOf = (it: AccordionItem, i: number): string | number => it.id ?? i;
  const open = signal(new Set<string | number>(props.open ?? []));
  const base = uid("m-acc");
  const toggle = (k: string | number): void => { open.update((s) => { const n = props.multiple ? new Set(s) : new Set<string | number>(); if (s.has(k)) n.delete(k); else n.add(k); return n; }); props.onToggle?.(k, open.peek().has(k)); };
  const nav = (e: KeyboardEvent): void => {
    // only this accordion's headers: one nested in a panel handles its own keys (and the key would bubble up here too)
    const root = e.currentTarget as HTMLElement;
    if (e.defaultPrevented) return;
    const btns = [...root.querySelectorAll<HTMLButtonElement>(".m-acc-btn:not(:disabled)")].filter((b) => b.closest(".m-accordion") === root);
    if (btns.includes(e.target as HTMLButtonElement)) roving(e, btns); // ↑ ↓ Home End, wrapping (each header stays a Tab stop)
  };
  const chev = (isOpen: () => boolean, it: AccordionItem): unknown => {
    const c = props.chevron;
    if (c === false) return null;
    const own = typeof c === "function" ? (c as (open: () => boolean, item: AccordionItem) => unknown)(isOpen, it) : c;
    const mine = own != null && own !== true;
    // follows the header button's aria-expanded; an own mark is drawn as given and turns half way round
    return h(Chevron, { direction: "down", size: "md", class: cx("m-acc-chev", mine && "is-own"), motion: props.animated === false ? false : undefined, icon: mine ? own : undefined });
  };
  return h("div", { class: () => cx("m-accordion", `m-accordion-${props.variant ?? "separated"}`, props.animated === false && "is-static", val(props.class)), onKeyDown: nav },
    props.items.map((it, i) => {
      const k = keyOf(it, i), isOpen = (): boolean => open().has(k), id = `${base}-${i}`;
      return h("div", { class: () => cx("m-acc-item", isOpen() && "is-open") },
        h("h3", { class: "m-acc-head" },
          // the header is a ListRow button (the plain one: titles wrap, no scrolling text is loaded)
          h(PlainListRow, { class: "m-acc-btn", id: `${id}-b`, "aria-expanded": () => String(isOpen()), "aria-controls": `${id}-p`, disabled: it.disabled, onClick: () => toggle(k), overflow: "wrap",
            lead: it.icon, title: h("span", { class: "m-acc-title" }, it.title), sub: it.subtitle, trail: chev(isOpen, it) })),
        h("div", { class: "m-acc-panel", id: `${id}-p`, role: "region", "aria-labelledby": `${id}-b`, inert: () => !isOpen() },
          h("div", { class: "m-acc-inner" }, h("div", { class: "m-acc-body" }, it.content))));
    }));
}
