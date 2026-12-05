// BulkActionBar (march/workspace): the bar that appears while items are selected — how many, "select all N", clear,
// and what to do with them (an OverflowToolbar: actions that do not fit go to its More menu). It slides in when the
// first item is selected and out when the selection empties (motion engine; replaceable or off), says the new count
// to screen readers, and Escape inside it clears the selection. It pairs with march/behaviors/lasso (marquee select)
// and march/behaviors/sortable (drag and drop), but it only reads a count: any selection model works.
import "./bulk-action-bar.css";
import { effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { play, type Played } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { formatCount } from "../../../ui/format.ts";
import { ownIcon } from "../../../ui/parts.ts";
import { Button } from "../../actions/button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { OverflowToolbar, type ToolbarItem } from "../../actions/overflow-toolbar/index.ts";
import { CountRoll } from "../../social/count-roll/index.ts";
import { x as xIcon } from "../../../icons/glyphs/x.ts";
import type { IconProp } from "../../../icons/types.ts";
import tr from "./tr.ts";

messages("tr", tr);

export type { ToolbarItem as BulkAction } from "../../actions/overflow-toolbar/index.ts";

/** Own texts. */
export interface BulkActionBarLabels {
  /** The count line (default "3 selected"). */
  selected?: ((count: number) => string) | undefined;
  /** The select-all button (default "Select all 120"). */
  selectAll?: ((total: number) => string) | undefined;
  /** The clear button's name (default "Clear selection"). */
  clear?: string | undefined;
  /** The bar's name (default "Bulk actions"). */
  bar?: string | undefined;
}

/** How the bar comes and goes: "slide" (default), "fade", "none" / false, or your own `(el, shown) => playback`. */
export type BulkActionBarMotion = "slide" | "fade" | "none" | false | ((el: HTMLElement, shown: boolean) => Played | void);

export interface BulkActionBarProps {
  /** How many items are selected; the bar shows while it is above 0. @tr Kaç öge seçili; 0'ın üstündeyken çubuk görünür. */
  count: MaybeFn<number>;
  /** How many items there are: with `onSelectAll`, a "Select all N" button shows while not all are selected. @tr Toplam öge sayısı: `onSelectAll` ile, hepsi seçili değilken "Tümünü seç" düğmesi görünür. */
  total?: MaybeFn<number | undefined>;
  /** What to do with the selection: buttons that collapse into a More menu when they do not fit (`{ id, label, icon, onSelect, danger, priority }`). @tr Seçimle yapılacaklar: sığmayınca Daha fazla menüsüne geçen düğmeler (`{ id, label, icon, onSelect, danger, priority }`). */
  actions?: MaybeFn<readonly ToolbarItem[]>;
  /** Called by "Select all N". @tr "Tümünü seç" ile çağrılır. */
  onSelectAll?: Handler<[]> | undefined;
  /** Called by the clear button and by Escape inside the bar. @tr Temizle düğmesi ve çubuktayken Escape ile çağrılır. */
  onClear?: Handler<[]> | undefined;
  /** "floating" (default: a raised bar pinned to the bottom of its scroll area) or "inline" (a strip in the flow, e.g. above a table). @tr "floating" (varsayılan: kaydırma alanının altına iğnelenmiş yükseltilmiş çubuk) ya da "inline" (akış içinde şerit, örneğin tablonun üstünde). */
  placement?: MaybeFn<"floating" | "inline" | undefined>;
  /** The count rolls like an odometer when it changes (default true). @tr Sayı değişince sayaç gibi döner (varsayılan true). */
  roll?: MaybeFn<boolean | undefined>;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: BulkActionBarLabels | undefined;
  /** Icon of the clear button (default ×). @tr Temizle düğmesinin ikonu (varsayılan ×). */
  clearIcon?: IconProp;
  /** Content after the actions that never collapses (a status, a link). @tr Eylemlerden sonra gelen, hiç daralmayan içerik (bir durum, bir bağlantı). */
  end?: unknown;
  /** How the bar comes and goes: "slide" (default), "fade", "none" / false, or `(el, shown) => playback`. @tr Çubuğun gelip gidişi: "slide" (varsayılan), "fade", "none" / false ya da `(el, shown) => playback`. */
  motion?: MaybeFn<BulkActionBarMotion | undefined>;
  /** Extra classes on the bar. @tr Çubuğa eklenen sınıflar. */
  class?: ClassProp;
}

const frames = (kind: "slide" | "fade", shown: boolean): Keyframe[] => {
  const off = kind === "slide" ? { opacity: 0, transform: "translateY(16px) scale(.98)" } : { opacity: 0 };
  const on = kind === "slide" ? { opacity: 1, transform: "none" } : { opacity: 1 };
  return shown ? [off, on] : [on, off];
};

/**
 * The bar of a selection: "3 selected", Select all, Clear and the actions. `<BulkActionBar count={$sel.length}
 * total={rows.length} actions={[{ id: "archive", label: "Archive", icon: archive, onSelect: archive }]} onClear={…} />`
 */
export function BulkActionBar(props: BulkActionBarProps): Element {
  const count = (): number => Math.max(0, val(props.count) ?? 0);
  const total = (): number | undefined => val(props.total);
  const open = (): boolean => count() > 0;
  const selectedText = (n: number): string => props.labels?.selected?.(n) ?? t`${formatCount(n, "full")} selected`;
  let root!: HTMLElement;
  let playing: Played | void;

  // come and go: the bar stays in the DOM (hidden while empty) so the toolbar keeps its measurements
  let first = true;
  effect(() => {
    const on = open();
    untrack(() => {
      const m = val(props.motion) ?? "slide";
      if (first || !root) { first = false; if (root) root.hidden = !on; return; }
      playing?.cancel?.();
      if (on) root.hidden = false;
      if (still(m)) { root.hidden = !on; return; }
      playing = typeof m === "function" ? m(root, on) : play(root, frames(m === "fade" ? "fade" : "slide", on), { duration: on ? 260 : 180, easing: on ? "spring" : "in", fill: "none" });
      if (!on) { const p = playing; void (p?.finished ?? Promise.resolve()).then(() => { if (p === playing && !open()) root.hidden = true; }, () => {}); }
    });
  });

  root = h("section", {
    class: () => cx("m-bulk-bar", `m-bulk-bar-${val(props.placement) ?? "floating"}`, open() && "is-open", val(props.class)),
    "aria-label": () => props.labels?.bar ?? t`Bulk actions`, hidden: untrack(open) ? null : "",
    onKeyDown: (e: KeyboardEvent) => { if (e.key === "Escape" && props.onClear && open()) { e.preventDefault(); props.onClear(); } },
  },
  h("div", { class: "m-bulk-bar-count" },
    props.onClear ? h(IconButton, { class: "m-bulk-bar-clear", size: "sm", shape: "round", label: () => props.labels?.clear ?? t`Clear selection`, icon: ownIcon(props.clearIcon ?? undefined, xIcon, "m-bulk-bar-own"), onClick: () => props.onClear?.() }) : null,
    // the number rolls; screen readers hear the whole sentence once per change (polite)
    h("span", { class: "m-bulk-bar-num", "aria-hidden": "true" }, h(CountRoll, { value: count, format: "full", roll: () => val(props.roll) !== false }), h("span", { class: "m-bulk-bar-word" }, () => selectedText(count()).replace(formatCount(count(), "full"), "").trim())),
    h("span", { class: "m-sr-only m-bulk-bar-said", "aria-live": "polite", "aria-atomic": "true" }, () => (open() ? selectedText(count()) : "")),
    () => {
      const all = total();
      return props.onSelectAll && all != null && count() < all
        ? h(Button, { class: "m-bulk-bar-all", size: "sm", variant: "ghost", onClick: () => props.onSelectAll?.() }, () => props.labels?.selectAll?.(all) ?? t`Select all ${formatCount(all, "full")}`)
        : null;
    }),
  h(OverflowToolbar, { class: "m-bulk-bar-actions", size: "sm", items: () => val(props.actions) ?? [], label: () => props.labels?.bar ?? t`Bulk actions`, end: props.end })) as HTMLElement;
  return root;
}
