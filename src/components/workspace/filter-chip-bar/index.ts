// FilterChipBar (march/workspace): a row of filter chips above a list or a search. Each chip is a toggle (Chip) with an
// icon and a count; one or many can be on (`multiple`), `bind:value` holds the selection, "Clear all" empties it. Chips
// that are on can show a remove button (applied filters) and move to the front; the moves glide (FLIP) and the chips
// pop in one after another (motion engine; replaceable or off). Too many chips: the row scrolls with faded edges and
// scroll buttons, wraps, or keeps the first N and puts the rest in a "+N" Menu. One Tab stop, arrow keys move between
// chips (mirrored in RTL), Delete / Backspace takes a filter off.
import "./filter-chip-bar.css";
import { signal, computed, effect, untrack, onCleanup, getOwner } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, isRtl, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { formatCount } from "../../../ui/format.ts";
import { observeSize } from "../../../ui/observe.ts";
import { ownIcon } from "../../../ui/parts.ts";
import { rovingFocus } from "../../../behaviors/roving-focus/index.ts";
import { Chip, type ChipProps } from "../../actions/chip/index.ts";
import { Button } from "../../actions/button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Menu } from "../../actions/menu/index.ts";
import { chevronLeft } from "../../../icons/glyphs/chevronLeft.ts";
import { chevronRight } from "../../../icons/glyphs/chevronRight.ts";
import type { IconProp } from "../../../icons/types.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One filter. */
export interface FilterOption {
  /** The value written into the selection. */
  value: string;
  /** The chip's text. */
  label: string;
  /** A leading icon. */
  icon?: IconProp;
  /** How many results this filter gives (shown after the label). */
  count?: number | undefined;
  /** The chip cannot be pressed. */
  disabled?: boolean | undefined;
  /** Colour family of the chip. */
  tone?: ChipProps["tone"];
}

/** Own texts. */
export interface FilterChipBarLabels {
  /** The bar's name (default "Filters"). */
  bar?: string | undefined;
  /** The clear button (default "Clear all"). */
  clearAll?: string | undefined;
  /** The "+N" menu button's name (default "3 more filters"). */
  more?: ((count: number) => string) | undefined;
  /** The scroll buttons (default "Scroll back" / "Scroll forward"). */
  back?: string | undefined;
  forward?: string | undefined;
  /** A chip's remove button (default "Remove filter Open"). */
  remove?: ((label: string) => string) | undefined;
}

/** How the chips move: "pop" (default), "fade", "none" / false, or your own `(chip, index) => void` for each appearing chip. */
export type FilterChipBarMotion = "pop" | "fade" | "none" | false | ((chip: HTMLElement, index: number) => unknown);

export interface FilterChipBarProps {
  /** The filters: `{ value, label, icon, count, disabled, tone }`. @tr Filtreler: `{ value, label, icon, count, disabled, tone }`. */
  options: MaybeFn<readonly FilterOption[]>;
  /** The selection: a list of values (multiple) or one value / null (single); with `setValue` (`bind:value`) it is controlled. @tr Seçim: değer listesi (çoklu) ya da tek değer / null (tekli); `setValue` ile (`bind:value`) denetimli olur. */
  value?: MaybeFn<readonly string[] | string | null | undefined>;
  /** Writes the selection back (`bind:value`). @tr Seçimi geri yazar (`bind:value`). */
  setValue?: ((v: never) => void) | undefined;
  /** Called with the new selection (always a list). @tr Yeni seçimle çağrılır (her zaman liste). */
  onChange?: Handler<[values: string[]]> | undefined;
  /** Many filters at once (default true); false: one at a time, pressing it again turns it off. @tr Aynı anda birden çok filtre (varsayılan true); false: tek filtre, yeniden basınca kapanır. */
  multiple?: MaybeFn<boolean | undefined>;
  /** Show each filter's count (default true). @tr Her filtrenin sayısını gösterir (varsayılan true). */
  counts?: MaybeFn<boolean | undefined>;
  /** Selected chips get a remove button (default false). @tr Seçili çiplere kaldır düğmesi gelir (varsayılan false). */
  removable?: MaybeFn<boolean | undefined>;
  /** Selected chips move to the front (default false). @tr Seçili çipler başa geçer (varsayılan false). */
  selectedFirst?: MaybeFn<boolean | undefined>;
  /** The "Clear all" button while something is selected (default true). @tr Bir şey seçiliyken "Tümünü temizle" düğmesi (varsayılan true). */
  clearAll?: MaybeFn<boolean | undefined>;
  /** Too many chips: "scroll" (default: faded edges and scroll buttons), "wrap", or "menu" (the first `max` stay, the rest go into a "+N" menu). @tr Çok çip: "scroll" (varsayılan: soluk kenarlar ve kaydırma düğmeleri), "wrap" ya da "menu" (ilk `max` kalır, kalanı "+N" menüsüne). */
  overflow?: MaybeFn<"scroll" | "wrap" | "menu" | undefined>;
  /** With overflow "menu": how many chips stay in the row (default 5; selected ones always stay). @tr overflow "menu" ile satırda kalan çip sayısı (varsayılan 5; seçililer hep kalır). */
  max?: MaybeFn<number | undefined>;
  /** sm or md (default). @tr sm ya da md (varsayılan). */
  size?: "sm" | "md";
  /** Own texts. @tr Kendi metinlerin. */
  labels?: FilterChipBarLabels | undefined;
  /** Icons of the scroll buttons (each: an icon, a node, or false). @tr Kaydırma düğmelerinin ikonları (her biri: ikon, düğüm ya da false). */
  icons?: { back?: IconProp; forward?: IconProp } | undefined;
  /** How chips appear and move: "pop" (default), "fade", "none" / false, or `(chip, index) => …`. @tr Çiplerin gelişi ve kayması: "pop" (varsayılan), "fade", "none" / false ya da `(chip, index) => …`. */
  motion?: MaybeFn<FilterChipBarMotion | undefined>;
  /** Extra classes on the bar. @tr Çubuğa eklenen sınıflar. */
  class?: ClassProp;
}

const asList = (v: readonly string[] | string | null | undefined): string[] => (v == null ? [] : typeof v === "string" ? [v] : [...v]);

/**
 * A row of filter chips with counts: `<FilterChipBar options={[{ value: "open", label: "Open", count: 12 }]}
 * bind:value={$filters} />`. One or many on, clear all, removable applied filters, scroll / wrap / "+N" menu.
 */
export function FilterChipBar(props: FilterChipBarProps): Element {
  const own = signal<string[]>(asList(untrack(() => val(props.value))));
  const selected = (): string[] => (props.setValue ? asList(val(props.value)) : own());
  if (!props.setValue && props.value !== undefined) effect(() => { const v = asList(val(props.value)); untrack(() => own.set(v)); });
  const multiple = (): boolean => val(props.multiple) !== false;
  const motion = (): FilterChipBarMotion => val(props.motion) ?? "pop";
  let track!: HTMLElement;
  const chips = new Map<string, HTMLElement>();

  // FLIP: where each chip was before a change made here, then glide from there (motion engine)
  const glide = (change: () => void): void => {
    const m = motion();
    if (still(m) || typeof m === "function") { change(); return; }
    const before = new Map([...chips].map(([k, el]) => [k, el.getBoundingClientRect()]));
    change();
    queueMicrotask(() => {
      for (const [k, el] of chips) {
        const a = before.get(k);
        if (!a || !el.isConnected) continue;
        const b = el.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
        if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) play(el, [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: 260, easing: "out", fill: "none" });
      }
    });
  };
  const set = (next: string[]): void => {
    // the chips are drawn again: keep the keyboard on the chip that had it
    const active = track?.ownerDocument.activeElement as HTMLElement | null;
    const keep = active && track.contains(active) ? active.getAttribute("data-value") : null;
    if (keep != null) queueMicrotask(() => { const hits = Array.from(track.querySelectorAll<HTMLElement>(".m-chip2-hit")); (hits.find((x) => x.getAttribute("data-value") === keep) ?? hits[0])?.focus(); });
    glide(() => {
      if (props.setValue) (props.setValue as (v: unknown) => void)(multiple() ? next : next[0] ?? null); else own.set(next);
    });
    props.onChange?.(next);
  };
  const toggle = (v: string): void => {
    const cur = untrack(selected);
    set(cur.includes(v) ? cur.filter((x) => x !== v) : multiple() ? [...cur, v] : [v]);
  };

  // what the row shows: options in order (selected first when asked), the rest in the "+N" menu
  const options = computed(() => val(props.options) ?? []);
  const ordered = computed(() => {
    const sel = selected(), list = [...options()];
    return val(props.selectedFirst) ? [...list.filter((o) => sel.includes(o.value)), ...list.filter((o) => !sel.includes(o.value))] : list;
  });
  const split = computed(() => {
    const list = ordered();
    if (val(props.overflow) !== "menu") return { row: list, rest: [] as FilterOption[] };
    const max = Math.max(0, val(props.max) ?? 5), sel = selected();
    const row = list.filter((o, i) => i < max || sel.includes(o.value));
    return { row, rest: list.filter((o) => !row.includes(o)) };
  });

  const chipOf = (o: FilterOption): HTMLElement => {
    const on = (): boolean => selected().includes(o.value);
    const el = h(Chip, {
      class: "m-filter-chip", tone: o.tone, icon: o.icon, size: props.size === "sm" ? "sm" : "md", selected: on,
      onClick: () => { if (!o.disabled) toggle(o.value); },
      onRemove: val(props.removable) && on() ? () => toggle(o.value) : undefined,
      removeLabel: () => props.labels?.remove?.(o.label) ?? t`Remove filter ${o.label}`,
    }, o.label, () => (val(props.counts) !== false && o.count != null ? h("span", { class: "m-filter-chip-count" }, formatCount(o.count)) : null)) as HTMLElement;
    const hit = el.querySelector<HTMLButtonElement>(".m-chip2-hit");
    if (hit) {
      hit.disabled = !!o.disabled;
      hit.setAttribute("data-value", o.value);
      hit.addEventListener("keydown", (e) => { if ((e.key === "Delete" || e.key === "Backspace") && on()) { e.preventDefault(); toggle(o.value); } });
    }
    return el;
  };

  // the chips are drawn again when the list or their remove buttons change; each appearing chip pops in, staggered
  let drawn = new Set<string>();
  const row = (): unknown => {
    const list = split().row;
    void selected(); void val(props.removable); void val(props.counts);
    return untrack(() => {
      chips.clear();
      const els = list.map((o) => { const el = chipOf(o); chips.set(o.value, el); return el; });
      const m = motion(), fresh = list.map((o, i) => [o, els[i] as HTMLElement] as const).filter(([o]) => !drawn.has(o.value));
      drawn = new Set(list.map((o) => o.value));
      if (!still(m) && fresh.length) queueMicrotask(() => fresh.forEach(([, el], i) => {
        if (typeof m === "function") m(el, i);
        else play(el, m === "fade" ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: "scale(.85)" }, { opacity: 1, transform: "none" }], { duration: 220, delay: Math.min(i, 8) * 28, easing: "spring", fill: "backwards" });
      }));
      return els;
    });
  };

  // scroll overflow: fades and buttons only on the side that has more
  const edges = signal({ start: false, end: false });
  const measure = (): void => {
    if (!track) return;
    const max = track.scrollWidth - track.clientWidth, pos = Math.abs(track.scrollLeft || 0);
    edges.set({ start: pos > 1, end: max - pos > 1 });
  };
  const scrollBy = (dir: 1 | -1): void => {
    const d = track.clientWidth * 0.7 * dir * (isRtl(track) ? -1 : 1);
    track.scrollBy?.({ left: d, behavior: still(motion()) ? "auto" : "smooth" });
  };
  const arrow = (dir: 1 | -1): unknown => () => (val(props.overflow) ?? "scroll") === "scroll" && (dir < 0 ? edges().start : edges().end)
    ? h(IconButton, { class: cx("m-filter-bar-arrow", dir < 0 ? "is-back" : "is-forward"), size: "sm", shape: "round", tabindex: "-1",
      label: () => (dir < 0 ? props.labels?.back ?? t`Scroll back` : props.labels?.forward ?? t`Scroll forward`),
      icon: ownIcon(dir < 0 ? props.icons?.back : props.icons?.forward, dir < 0 ? chevronLeft : chevronRight, "m-filter-bar-own"), onClick: () => scrollBy(dir) })
    : null;

  const root = h("div", {
    class: () => cx("m-filter-bar", `m-filter-bar-${val(props.overflow) ?? "scroll"}`, edges().start && "is-start", edges().end && "is-end", val(props.class)),
    role: "toolbar", "aria-label": () => props.labels?.bar ?? t`Filters`,
  },
  arrow(-1),
  h("div", { class: "m-filter-bar-track", ref: (x: HTMLElement) => { track = x; }, onScroll: measure }, row,
    () => {
      const rest = split().rest;
      return rest.length ? h(Menu, { class: "m-filter-bar-more", size: "sm", variant: "ghost", label: props.labels?.more?.(rest.length) ?? t`${rest.length} more filters`, trigger: `+${rest.length}`,
        items: rest.map((o) => ({ label: o.count != null && val(props.counts) !== false ? `${o.label} (${formatCount(o.count)})` : o.label, icon: o.icon, disabled: !!o.disabled, checked: () => selected().includes(o.value), onSelect: () => toggle(o.value) })) }) : null;
    }),
  arrow(1),
  () => (val(props.clearAll) !== false && selected().length
    ? h(Button, { class: "m-filter-bar-clear", size: "sm", variant: "ghost", onClick: () => set([]) }, () => props.labels?.clearAll ?? t`Clear all`)
    : null)) as HTMLElement;

  const stopRoving = rovingFocus(track, { orientation: "horizontal", selector: ".m-chip2-hit, .m-filter-bar-more" });
  const stopSize = observeSize(track, measure);
  if (getOwner()) onCleanup(() => { stopRoving(); stopSize(); });
  queueMicrotask(measure);
  return root;
}
