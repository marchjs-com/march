// TransferList (march/entry): two lists side by side, the items still available and the ones chosen. Each list has a
// title with a count, a search, a select-all box and checkbox rows (an OptionList, one listbox each). The buttons in
// between move the checked items (or all of them) across; Enter or a double click moves one; items drag between the
// lists and the chosen list reorders (march/behaviors/sortable, Alt + ↑ / ↓ from the keyboard). The value is the chosen
// keys in their order (`bind:value`). Moved items glide to their new places on the motion engine; on a narrow screen
// the lists stack and the arrows turn downwards.
import "./transfer-list.css";
import { signal, computed, effect, untrack, batch, type Signal } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, clamp, cx, uid, on, setStyle, type MaybeFn, type Handler } from "../../../core/util.ts";
import { fold } from "../../../core/text.ts";
import { model, type ControlProps } from "../../../forms/util.ts";
import { locked } from "../../../ui/behave.ts";
import { owned } from "../../../ui/observe.ts";
import { glyph } from "../../../ui/util.ts";
import { play, type Played } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { sortable, type SortDrop } from "../../../behaviors/sortable/index.ts";
import { OptionList, type OptionItem, type OptionState } from "../../forms/option-list/index.ts";
import { Checkbox } from "../../forms/checkbox/index.ts";
import { SearchBox } from "../../forms/search-box/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Empty } from "../../feedback/empty/index.ts";
import { chevronRight } from "../../../icons/glyphs/chevronRight.ts";
import { chevronLeft } from "../../../icons/glyphs/chevronLeft.ts";
import type { IconProp } from "../../../icons/types.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One item of a TransferList. */
export interface TransferItem {
  /** Unique key; the value holds these. */
  key: string;
  label: string;
  /** Second line (or any node). */
  hint?: unknown;
  /** Before the label: an icon, an emoji, an avatar. */
  icon?: unknown;
  /** Cannot be checked or moved (it stays on its side). */
  disabled?: boolean | undefined;
  /** Anything of yours (for `renderItem`). */
  data?: unknown;
}

/** The two lists. */
export type TransferSide = "available" | "chosen";

/** What `renderItem` gets besides the item. */
export interface TransferItemState { side: TransferSide; checked: () => boolean; active: () => boolean; index: number }

/** Every text TransferList writes (all translated by default). */
export interface TransferListLabels {
  /** Title of the first list (default "Available"). */
  available?: string | undefined;
  /** Title of the second list (default "Chosen"). */
  chosen?: string | undefined;
  /** The count beside a title (default "3 of 12 selected", or "12 items" while nothing is checked). */
  count?: ((checked: number, total: number, side: TransferSide) => string) | undefined;
  /** Placeholder and name of the searches (default "Search"). */
  search?: string | undefined;
  /** Name of a list's select-all box (default "Select all"). */
  selectAll?: string | undefined;
  /** The move buttons (defaults "Move checked to Chosen", "Move all to Chosen", "Move checked back", "Move all back"). */
  toChosen?: string | undefined;
  allToChosen?: string | undefined;
  toAvailable?: string | undefined;
  allToAvailable?: string | undefined;
  /** Name of the group of move buttons (default "Move items"). */
  moves?: string | undefined;
  /** Announced after a move (default "3 moved to Chosen"). */
  moved?: ((count: number, to: string) => string) | undefined;
  /** Announced after a reorder (default "Ankara, position 2 of 5"). */
  reordered?: ((label: string, position: number, count: number) => string) | undefined;
  /** Said when `max` stops a move (default "Up to 5 can be chosen"). */
  full?: ((max: number) => string) | undefined;
  /** Empty lists (defaults "Nothing left to choose", "Nothing chosen yet"). */
  emptyAvailable?: string | undefined;
  emptyChosen?: string | undefined;
  /** A search with no hit (default `Nothing matches "…"`). */
  noMatch?: ((query: string) => string) | undefined;
}

/** Own icons of the move buttons. */
export interface TransferListIcons { toChosen?: IconProp; allToChosen?: IconProp; toAvailable?: IconProp; allToAvailable?: IconProp }

/** How moved items travel: "glide" (default), "none" / false, or your own `(el, from) => playback` (`from`: the old box, null for a new row). */
export type TransferMotion = "glide" | "none" | false | ((el: HTMLElement, from: DOMRect | null) => Played | void);

export interface TransferListProps extends ControlProps<string[]> {
  /** Every item: `[{ key, label, hint?, icon?, disabled? }]` (or an accessor). @tr Bütün ögeler: `[{ key, label, hint?, icon?, disabled? }]` (ya da bir erişimci). */
  items: MaybeFn<readonly TransferItem[]>;
  /** Most items the chosen list takes; moves past it are cut and said. @tr Seçilen listenin alabileceği en fazla öge; aşan taşımalar kesilir ve söylenir. */
  max?: MaybeFn<number | undefined>;
  /** A search above each list (default true). @tr Her listenin üstünde arama (varsayılan true). */
  search?: MaybeFn<boolean | undefined>;
  /** The "move all" buttons (default true). @tr "Hepsini taşı" düğmeleri (varsayılan true). */
  moveAll?: MaybeFn<boolean | undefined>;
  /** Drag between the lists and reorder the chosen list by dragging and with Alt + ↑ / ↓ (default true). @tr Listeler arasında sürükleme ve seçilen listeyi sürükleyerek ya da Alt + ↑ / ↓ ile sıralama (varsayılan true). */
  reorder?: MaybeFn<boolean | undefined>;
  /** Height of each list's scroll area, px (default 280). @tr Her listenin kaydırma alanının yüksekliği, px (varsayılan 280). */
  height?: MaybeFn<number | undefined>;
  /** Row size: "sm" or "md" (default). @tr Satır boyutu: "sm" ya da "md" (varsayılan). */
  size?: MaybeFn<"sm" | "md" | undefined>;
  /** Draws the inside of a row (after its checkbox): `(item, state) => node`. @tr Satırın içini çizer (onay kutusundan sonra): `(item, state) => node`. */
  renderItem?: ((item: TransferItem, state: TransferItemState) => unknown) | undefined;
  /** Own empty state of a list: `(side, query) => node` (default: an Empty with the texts in `labels`). @tr Bir listenin kendi boş durumu: `(side, query) => node` (varsayılan: `labels`'taki metinlerle bir Empty). */
  empty?: ((side: TransferSide, query: string) => unknown) | undefined;
  /** Own icons of the move buttons: `{ toChosen, allToChosen, toAvailable, allToAvailable }` (mirrored in RTL). @tr Taşıma düğmelerinin kendi ikonları: `{ toChosen, allToChosen, toAvailable, allToAvailable }` (RTL'de aynalanır). */
  icons?: TransferListIcons | undefined;
  /** How moved items travel: "glide" (default), "none" / false, or `(el, from) => playback`. @tr Taşınan ögelerin hareketi: "glide" (varsayılan), "none" / false ya da `(el, from) => playback`. */
  motion?: MaybeFn<TransferMotion | undefined>;
  /** Every text: titles, counts, buttons, announcements, empty states. @tr Bütün metinler: başlıklar, sayılar, düğmeler, duyurular, boş durumlar. */
  labels?: TransferListLabels | undefined;
  /** Called after every move with the moved keys and where they went. @tr Her taşımadan sonra taşınan anahtarlar ve gittikleri yerle çağrılır. */
  onMove?: Handler<[keys: string[], to: TransferSide]> | undefined;
}

const GLIDE = { duration: 280, easing: "out", fill: "none" } as const;
const ARRIVE = [{ opacity: 0, transform: "scale(.96)" }, { opacity: 1, transform: "none" }];

interface Side {
  name: TransferSide;
  query: Signal<string>;
  checked: Signal<string[]>;
  list: () => TransferItem[];
  shown: () => TransferItem[];
  el?: HTMLElement;
}

/**
 * Two lists, available and chosen, with checkboxes, searches and move buttons; drag between them and reorder the
 * chosen one. `<TransferList items={cities} bind:value={$picked} max={5} />` — the value is the chosen keys in order.
 */
export function TransferList(props: TransferListProps): Element {
  const id = uid("m-tfl");
  const [get, set] = model<string[]>(props, []);
  const L = (): TransferListLabels => props.labels ?? {};
  const items = (): readonly TransferItem[] => val(props.items) ?? [];
  const byKey = computed(() => new Map(items().map((it) => [it.key, it])));
  const chosenKeys = computed(() => { const m = byKey(); return (get() ?? []).filter((k) => m.has(k)); });
  const max = (): number => val(props.max) ?? Infinity;
  const motionOff = (): boolean => still(props.motion as MaybeFn<unknown>);
  const canReorder = (): boolean => val(props.reorder) !== false && !locked(props);
  const said = signal("");
  const say = (s: string): void => { said.set(""); said.set(s); };
  const title = (s: TransferSide): string => (s === "available" ? L().available ?? t`Available` : L().chosen ?? t`Chosen`);

  const side = (name: TransferSide): Side => {
    const query = signal(""), checked = signal<string[]>([]);
    const list = computed((): TransferItem[] => {
      const m = byKey(), have = new Set(chosenKeys());
      return name === "chosen" ? chosenKeys().map((k) => m.get(k)!) : items().filter((it) => !have.has(it.key));
    });
    const shown = computed(() => {
      const q = fold(query().trim());
      return q ? list().filter((it) => fold(it.label).includes(q) || (typeof it.hint === "string" && fold(it.hint).includes(q))) : list();
    });
    // a checked key that left this side is no longer checked here
    effect(() => { const keys = new Set(list().map((it) => it.key)); untrack(() => { const c = checked(); if (c.some((k) => !keys.has(k))) checked.set(c.filter((k) => keys.has(k))); }); });
    return { name, query, checked, list, shown };
  };
  const sides: Record<TransferSide, Side> = { available: side("available"), chosen: side("chosen") };
  const other = (s: TransferSide): TransferSide => (s === "available" ? "chosen" : "available");
  const movable = (s: Side, keys: readonly string[]): string[] => { const m = untrack(byKey); return keys.filter((k) => { const it = m.get(k); return it && !it.disabled; }); };

  // ---- the glide: every row's box before a change, then each row plays from its old box (FLIP on the motion engine)
  const rowsOf = (s: Side): [string, HTMLElement][] => {
    const shown = untrack(s.shown);
    return Array.from(s.el?.querySelectorAll<HTMLElement>(".m-option-list-row") ?? []).map((el) => [shown[Number(el.dataset["index"])]?.key ?? "", el]);
  };
  const boxes = (): Map<string, DOMRect> => {
    const m = new Map<string, DOMRect>();
    for (const s of [sides.available, sides.chosen]) for (const [k, el] of rowsOf(s)) if (k) m.set(k, el.getBoundingClientRect());
    return m;
  };
  const glide = (before: Map<string, DOMRect>, moved: ReadonlySet<string>): void => {
    if (motionOff()) return;
    const m = val(props.motion as MaybeFn<unknown>);
    queueMicrotask(() => {
      for (const s of [sides.available, sides.chosen]) for (const [k, el] of rowsOf(s)) {
        const a = before.get(k) ?? null;
        if (typeof m === "function") { if (a || moved.has(k)) (m as (el: HTMLElement, from: DOMRect | null) => unknown)(el, a); continue; }
        if (!a) { if (moved.has(k)) play(el, ARRIVE, GLIDE); continue; }
        const b = el.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
        if (Math.abs(dx) >= 1 || Math.abs(dy) >= 1) play(el, [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], GLIDE);
      }
    });
  };

  // ---- the value: moves and reorders
  /** Puts `keys` on side `to` (into the chosen order at `at`, default the end); returns the keys that moved. */
  const move = (keys: readonly string[], to: TransferSide, at?: number, animate = true): string[] => {
    if (untrack(() => locked(props))) return [];
    let keep = untrack(chosenKeys);
    let go = movable(sides[other(to)], keys), cut = "";
    if (to === "chosen") {
      go = go.filter((k) => !keep.includes(k));
      const room = Math.max(0, untrack(max) - keep.length);
      if (go.length > room) { cut = L().full?.(untrack(max)) ?? t`Up to ${untrack(max)} can be chosen`; go = go.slice(0, room); }
      if (!go.length) { if (cut) say(cut); return []; }
      const i = at == null ? keep.length : clamp(at, 0, keep.length);
      keep = [...keep.slice(0, i), ...go, ...keep.slice(i)];
    } else {
      go = go.filter((k) => keep.includes(k));
      if (!go.length) return [];
      keep = keep.filter((k) => !go.includes(k));
    }
    const before = animate ? boxes() : null;
    batch(() => {
      for (const s of [sides.available, sides.chosen]) s.checked.set(untrack(s.checked).filter((k) => !go.includes(k)));
      set(keep);
    });
    if (before) glide(before, new Set(go));
    props.onMove?.(go, to);
    const done = L().moved?.(go.length, title(to)) ?? t`${go.length} moved to ${title(to)}`;
    say(cut ? `${done}. ${cut}` : done);
    return go;
  };
  /** Moves one chosen key to a new place in the chosen order. */
  const reorderTo = (key: string, at: number, animate = true): void => {
    const cur = untrack(chosenKeys).filter((k) => k !== key);
    const i = clamp(at, 0, cur.length);
    const next = [...cur.slice(0, i), key, ...cur.slice(i)];
    if (next.every((k, j) => k === untrack(chosenKeys)[j])) return;
    const before = animate ? boxes() : null;
    set(next);
    if (before) glide(before, new Set());
    const it = untrack(byKey).get(key);
    say(L().reordered?.(it?.label ?? key, i + 1, next.length) ?? t`${it?.label ?? key}, position ${i + 1} of ${next.length}`);
  };
  const focusRow = (s: Side, key: string | undefined, fallback = 0): void => {
    queueMicrotask(() => {
      const rows = rowsOf(s), hit = rows.find(([k]) => k === key) ?? rows[Math.min(fallback, rows.length - 1)];
      (hit?.[1] ?? s.el)?.focus?.();
    });
  };

  // ---- drag and drop (sortable): between the lists and inside the chosen one; the app's data changes in onDrop
  const onDrop = (d: SortDrop): void => {
    const from = sides[d.from as TransferSide], to = d.to as TransferSide;
    if (!from || !sides[to]) return;
    // the rows the drop was counted among: the target's enabled rows without the dragged one
    const among = rowsOf(sides[to]).filter(([k, el]) => k !== d.key && !el.hasAttribute("disabled")).map(([k]) => k);
    if (to === "available") { move(untrack(from.checked).includes(d.key) ? untrack(from.checked) : [d.key], "available", undefined, false); return; }
    const cur = untrack(chosenKeys).filter((k) => k !== d.key), next = among[d.index], prev = among[d.index - 1];
    const at = next != null ? cur.indexOf(next) : prev != null ? cur.indexOf(prev) + 1 : d.index === 0 && among.length ? 0 : cur.length;
    if (from.name === "chosen") reorderTo(d.key, at, false);
    else move(untrack(from.checked).includes(d.key) ? untrack(from.checked) : [d.key], "chosen", at, false);
  };

  // ---- one list: header (select all, title, count), search, rows
  const list = (s: Side): Element => {
    const titleId = `${id}-${s.name}`;
    const enabledShown = (): TransferItem[] => s.shown().filter((it) => !it.disabled);
    const allOn = (): boolean => { const e = enabledShown(); return e.length > 0 && e.every((it) => s.checked().includes(it.key)); };
    const someOn = (): boolean => !allOn() && enabledShown().some((it) => s.checked().includes(it.key));
    const lock = (): boolean => locked(props);
    // the drawn box of a row: an inert Checkbox (the row is the option; a click anywhere on it toggles)
    const mark = (key: string): unknown => h("span", { class: "m-tfl-mark", "aria-hidden": "true" },
      h(Checkbox, { tabIndex: -1, get value() { return s.checked().includes(key); }, get disabled() { return lock() || !!untrack(byKey).get(key)?.disabled; } }));
    const options = computed((): OptionItem<string>[] => s.shown().map((it) => ({
      value: it.key, label: it.label, hint: it.hint, disabled: !!it.disabled || lock(),
      icon: () => [mark(it.key), it.icon ?? null],
    })));
    const render = props.renderItem;
    const empty = (): unknown => {
      const q = s.query().trim();
      if (props.empty) return props.empty(s.name, q);
      return h(Empty, { size: "sm", class: "m-tfl-empty", title: q ? L().noMatch?.(q) ?? t`Nothing matches "${q}"` : s.name === "available" ? L().emptyAvailable ?? t`Nothing left to choose` : L().emptyChosen ?? t`Nothing chosen yet` });
    };
    const ol = h(OptionList<string>, {
      id: `${id}-${s.name}-list`, mode: "listbox", multiple: true, check: false, value: s.checked, options, empty,
      size: () => val(props.size), label: () => title(s.name), overflow: "ellipsis", class: "m-tfl-options",
      ...(render ? { renderOption: (o: OptionItem<string>, st: OptionState) => { const it = untrack(byKey).get(o.value)!; return [mark(it.key), render(it, { side: s.name, checked: st.selected, active: st.active, index: st.index })]; } } : null),
    }) as HTMLElement;
    s.el = ol;
    const body = h("div", { class: "m-tfl-body", onDblClick: (e: MouseEvent) => {
      const row = (e.target as Element).closest<HTMLElement>(".m-option-list-row");
      const key = row && untrack(s.shown)[Number(row.dataset["index"])]?.key;
      if (key) { e.preventDefault(); move([key], other(s.name)); }
    } }, ol) as HTMLElement;
    // keys on a row, before the list's own: Enter moves it across, Alt + ↑ / ↓ reorders the chosen list
    on(body, "keydown", (e: KeyboardEvent) => {
      const row = (e.target as Element).closest?.<HTMLElement>(".m-option-list-row");
      if (!row) return;
      const i = Number(row.dataset["index"]), shown = untrack(s.shown), it = shown[i];
      if (!it) return;
      if (e.key === "Enter" && !e.altKey && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        if (move([it.key], other(s.name)).length) focusRow(s, shown[i + 1]?.key ?? shown[i - 1]?.key, i);
      } else if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown") && s.name === "chosen") {
        e.preventDefault(); e.stopPropagation();
        if (!canReorder()) return;
        const near = shown[i + (e.key === "ArrowUp" ? -1 : 1)];
        if (!near) return;
        const cur = untrack(chosenKeys);
        reorderTo(it.key, cur.filter((k) => k !== it.key).indexOf(near.key) + (e.key === "ArrowUp" ? 0 : 1));
        focusRow(s, it.key);
      }
    }, true);
    owned(sortable(ol, {
      id: s.name, group: id, items: ".m-option-list-row:not([disabled])", scroll: body, keyboard: false,
      key: (el) => untrack(s.shown)[Number(el.dataset["index"])]?.key ?? "",
      label: (el) => untrack(s.shown)[Number(el.dataset["index"])]?.label ?? "",
      disabled: () => !canReorder(), motion: () => !motionOff(),
      // the available list keeps the items' own order: it takes items from the chosen list but does not reorder
      accepts: (item) => s.name === "chosen" || item.from !== "available",
      onDrop,
    }));
    const head = h("div", { class: "m-tfl-head" },
      h(Checkbox, {
        class: "m-tfl-all", get "aria-label"() { return `${L().selectAll ?? t`Select all`}: ${title(s.name)}`; },
        get value() { return allOn(); }, get indeterminate() { return someOn(); }, get disabled() { return lock() || !enabledShown().length; },
        onChange: (on: boolean) => { const keys = enabledShown().map((it) => it.key); s.checked.set(on ? [...new Set([...untrack(s.checked), ...keys])] : untrack(s.checked).filter((k) => !keys.includes(k))); },
      }),
      h("span", { class: "m-tfl-title", id: titleId }, () => title(s.name)),
      h("span", { class: "m-tfl-count" }, () => {
        const c = s.checked().length, n = s.list().length;
        if (L().count) return L().count!(c, n, s.name);
        if (s.name === "chosen" && max() !== Infinity) return c ? t`${c} of ${n} selected` + ` · ${n}/${max()}` : `${n}/${max()}`;
        return c ? t`${c} of ${n} selected` : t`${n} items`;
      }));
    return h("section", { class: () => cx("m-tfl-list", `m-tfl-${s.name}`, s.name === "chosen" && max() !== Infinity && s.list().length >= max() && "is-full"), "aria-labelledby": titleId },
      head,
      () => (val(props.search) === false ? null : h(SearchBox, {
        class: "m-tfl-search", size: "sm", value: s.query, debounce: 0, disabled: lock,
        placeholder: () => L().search ?? t`Search`, label: () => `${L().search ?? t`Search`}: ${title(s.name)}`,
      })),
      body);
  };

  // ---- the move buttons
  const dbl = (def: Parameters<typeof glyph>[0]): Element => h("span", { class: "m-tfl-dbl", "aria-hidden": "true" }, glyph(def), glyph(def)) as Element;
  const checkedMovable = (s: Side): string[] => movable(s, s.checked());
  const allMovable = (s: Side): string[] => movable(s, s.shown().map((it) => it.key));
  const full = (): boolean => chosenKeys().length >= max();
  const button = (cls: string, label: () => string, icon: unknown, keys: () => string[], to: TransferSide): Element =>
    h(IconButton, { class: cx("m-tfl-move", cls), size: "sm", variant: "secondary", label, icon, disabled: () => locked(props) || !keys().length || (to === "chosen" && full()), onClick: () => move(keys(), to) }) as Element;
  const ic = props.icons ?? {};
  const moves = h("div", { class: "m-tfl-moves", role: "group", "aria-label": () => L().moves ?? t`Move items` },
    () => (val(props.moveAll) === false ? null : button("m-tfl-all-in", () => L().allToChosen ?? t`Move all to ${title("chosen")}`, ic.allToChosen ?? dbl(chevronRight), () => allMovable(sides.available), "chosen")),
    button("m-tfl-in", () => L().toChosen ?? t`Move checked to ${title("chosen")}`, ic.toChosen ?? chevronRight, () => checkedMovable(sides.available), "chosen"),
    button("m-tfl-out", () => L().toAvailable ?? t`Move checked back`, ic.toAvailable ?? chevronLeft, () => checkedMovable(sides.chosen), "available"),
    () => (val(props.moveAll) === false ? null : button("m-tfl-all-out", () => L().allToAvailable ?? t`Move all back`, ic.allToAvailable ?? dbl(chevronLeft), () => allMovable(sides.chosen), "available")));

  const root = h("div", {
    class: () => cx("m-tfl", val(props.size) === "sm" && "m-tfl-sm", locked(props) && "is-locked", props.invalid && "is-invalid", val(props.class as MaybeFn<unknown>) as string),
    id: props.id ?? null, role: "group", "aria-label": () => props["aria-label"] ?? props.ariaLabel ?? null, "aria-labelledby": () => props.labelledby ?? null,
    "aria-describedby": () => props.describedby ?? null,
  },
  h("div", { class: "m-tfl-grid" }, list(sides.available), moves, list(sides.chosen)),
  h("div", { class: "m-sr-only", role: "status", "aria-live": "polite" }, said),
  props.name ? h("input", { type: "hidden", name: props.name, value: () => chosenKeys().join(",") }) : null) as HTMLElement;
  effect(() => { const px = val(props.height); setStyle(root, { "--m-tfl-h": px ? `${px}px` : null }); });
  return root;
}
