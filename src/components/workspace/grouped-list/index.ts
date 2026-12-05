// GroupedList (march/workspace): a long list in groups — contacts by letter, tasks by status, files by type — with
// headers that stick to the top while their group scrolls past. Groups come from a key function (`groupBy`, default
// the first letter of each item's title) or are given (`groups`). Each header folds its group (count in a Badge; the
// rows slide back in when it opens), an IndexRail (`index`) jumps between groups and follows the scroll, rows are
// ListRows (or your own), selection is single or multiple, and `sortable` lets rows be dragged within and between
// groups (march/behaviors/sortable: pointer and keyboard; `onDrop` reports the move, `applyDrop` applies it).
import "./grouped-list.css";
import { signal, computed, effect, untrack, onCleanup, getOwner } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages, locale } from "../../../core/i18n.ts";
import { val, cx, uid, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { collator } from "../../../core/text.ts";
import { scrollIntoArea } from "../../../ui/observe.ts";
import { rovingFocus } from "../../../behaviors/roving-focus/index.ts";
import { sortable, type SortDrop } from "../../../behaviors/sortable/index.ts";
import { glyph } from "../../../ui/util.ts";
import { chevronDown } from "../../../icons/glyphs/chevronDown.ts";
import { ListRow } from "../../data/list-row/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { Empty } from "../../feedback/empty/index.ts";
import { IndexRail, indexLetter, alphabetOf } from "../index-rail/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A given group. */
export interface ListGroup<T> {
  id: string;
  /** Header text (default: the id). */
  title?: unknown;
  items: readonly T[];
}

/** Own texts. */
export interface GroupedListLabels {
  /** The list's name (default "List"). */
  list?: string | undefined;
  /** The empty state's title (default "Nothing here yet"). */
  empty?: string | undefined;
  /** A group's count, spoken (default "12 items"). */
  count?: ((n: number) => string) | undefined;
}

export interface GroupedListProps<T> {
  /** The items, grouped by `groupBy`. @tr Ögeler; `groupBy` ile gruplanır. */
  items?: MaybeFn<readonly T[] | undefined>;
  /** Group key of an item (default: the first letter of its title, in the locale's alphabet). @tr Bir ögenin grup anahtarı (varsayılan: başlığının ilk harfi, dilin alfabesinde). */
  groupBy?: ((item: T) => string) | undefined;
  /** Given groups `{ id, title, items }` instead of `items` + `groupBy` (kept in this order). @tr `items` + `groupBy` yerine verilen gruplar `{ id, title, items }` (bu sırayla). */
  groups?: MaybeFn<readonly ListGroup<T>[] | undefined>;
  /** Order of grouped keys: "asc" (default, locale-aware, "#" last), "desc", "none" (first seen) or a compare function. @tr Grup anahtarlarının sırası: "asc" (varsayılan, dile duyarlı, "#" sonda), "desc", "none" (ilk görülen) ya da karşılaştırma fonksiyonu. */
  groupOrder?: "asc" | "desc" | "none" | ((a: string, b: string) => number) | undefined;
  /** Header content of a group (default: its title or id). @tr Bir grubun başlık içeriği (varsayılan: başlığı ya da kimliği). */
  groupTitle?: ((id: string, items: readonly T[]) => unknown) | undefined;
  /** Stable key of an item (default: its `id`). @tr Bir ögenin kalıcı anahtarı (varsayılan: `id`'si). */
  itemKey?: ((item: T) => string) | undefined;
  /** Main line of a row (default: `title`, `name` or `label`). @tr Satırın ana satırı (varsayılan: `title`, `name` ya da `label`). */
  title?: ((item: T) => unknown) | undefined;
  /** Second line of a row (default: `sub` or `subtitle`). @tr Satırın ikinci satırı (varsayılan: `sub` ya da `subtitle`). */
  sub?: ((item: T) => unknown) | undefined;
  /** Lead of a row: an icon, an Avatar… (default: `lead` or `icon`). @tr Satırın başı: ikon, Avatar… (varsayılan: `lead` ya da `icon`). */
  lead?: ((item: T) => unknown) | undefined;
  /** Trail of a row (default: `trail` or `meta`). @tr Satırın sonu (varsayılan: `trail` ya da `meta`). */
  trail?: ((item: T) => unknown) | undefined;
  /** Your own row content instead of the ListRow. @tr ListRow yerine kendi satır içeriğin. */
  row?: ((item: T, ctx: { selected: () => boolean; group: string }) => unknown) | undefined;
  /** Called when a row is opened (clicked, Enter). @tr Bir satır açılınca (tıklama, Enter) çağrılır. */
  onOpen?: Handler<[item: T]> | undefined;
  /** "none" (default), "single" or "multiple": rows are toggles. @tr "none" (varsayılan), "single" ya da "multiple": satırlar aç / kapa olur. */
  selection?: MaybeFn<"none" | "single" | "multiple" | undefined>;
  /** Selected keys; with `setValue` (`bind:value`) controlled. @tr Seçili anahtarlar; `setValue` ile (`bind:value`) denetimli. */
  value?: MaybeFn<readonly string[] | undefined>;
  /** Writes the selection back (`bind:value`). @tr Seçimi geri yazar (`bind:value`). */
  setValue?: ((keys: string[]) => void) | undefined;
  /** Headers fold their group (default true). @tr Başlıklar grubunu katlar (varsayılan true). */
  collapsible?: MaybeFn<boolean | undefined>;
  /** Folded group ids; with `onCollapsedChange` controlled. @tr Katlanmış grup kimlikleri; `onCollapsedChange` ile denetimli. */
  collapsed?: MaybeFn<readonly string[] | undefined>;
  /** Called with the folded group ids. @tr Katlanmış grup kimlikleriyle çağrılır. */
  onCollapsedChange?: Handler<[ids: string[]]> | undefined;
  /** The count beside each header (default true). @tr Her başlığın yanındaki sayı (varsayılan true). */
  counts?: MaybeFn<boolean | undefined>;
  /** An IndexRail beside the list that jumps to groups and follows the scroll (default false). @tr Listenin yanında gruplara atlayan ve kaydırmayı izleyen IndexRail (varsayılan false). */
  index?: MaybeFn<boolean | undefined>;
  /** Rows can be dragged within and between groups (default false); handle the move in `onDrop`. @tr Satırlar gruplar içinde ve arasında sürüklenebilir (varsayılan false); taşımayı `onDrop` ile işle. */
  sortable?: MaybeFn<boolean | undefined>;
  /** A row was dropped: `{ key, from, to, fromIndex, index }` (group ids); `applyDrop` applies it to groups. @tr Bir satır bırakıldı: `{ key, from, to, fromIndex, index }` (grup kimlikleri); `applyDrop` gruplara uygular. */
  onDrop?: Handler<[drop: SortDrop]> | undefined;
  /** Shown when there are no items (default: an Empty state). @tr Öge yokken gösterilir (varsayılan: Empty durumu). */
  empty?: unknown;
  /** Max height of the scrolling list, any CSS length (default: none, the page scrolls). @tr Kayan listenin en büyük yüksekliği, herhangi bir CSS uzunluğu (varsayılan: yok, sayfa kayar). */
  height?: MaybeFn<string | undefined>;
  /** Row size: sm, md (default) or lg. @tr Satır boyutu: sm, md (varsayılan) ya da lg. */
  size?: MaybeFn<"sm" | "md" | "lg" | undefined>;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: GroupedListLabels | undefined;
  /** false (or reduced motion): groups open without the rows sliding in. @tr false (ya da azaltılmış hareket): gruplar satırlar kaymadan açılır. */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes on the list. @tr Listeye eklenen sınıflar. */
  class?: ClassProp;
}

const field = (it: unknown, ...ks: string[]): unknown => { for (const k of ks) { const v = (it as Record<string, unknown> | null)?.[k]; if (v != null) return v; } return undefined; };

/**
 * A list in groups with sticky headers: `<GroupedList items={contacts} index selection="multiple" bind:value={$sel} />`.
 * Folding groups, an A–Z rail, ListRow rows (or your own), selection and drag to reorder.
 */
export function GroupedList<T>(props: GroupedListProps<T>): Element {
  const keyOf = props.itemKey ?? ((it: T): string => String(field(it, "id", "key") ?? it));
  const titleOf = props.title ?? ((it: T): unknown => field(it, "title", "name", "label") ?? String(it));
  const textOf = (it: T): string => { const x = titleOf(it); return typeof x === "string" ? x : String(field(it, "title", "name", "label") ?? ""); };

  const groups = computed((): ListGroup<T>[] => {
    const given = val(props.groups);
    if (given) return [...given];
    const loc = locale(), letters = alphabetOf(loc), by = props.groupBy ?? ((it: T): string => indexLetter(textOf(it), letters, loc));
    const m = new Map<string, T[]>();
    for (const it of val(props.items) ?? []) { const k = by(it); let g = m.get(k); if (!g) m.set(k, g = []); g.push(it); }
    const ids = [...m.keys()], o = props.groupOrder ?? "asc", c = collator(loc);
    if (typeof o === "function") ids.sort(o);
    else if (o !== "none") { ids.sort((a, b) => (a === "#" ? 1 : b === "#" ? -1 : c.compare(a, b))); if (o === "desc") ids.reverse(); }
    return ids.map((id) => ({ id, items: m.get(id) ?? [] }));
  });

  // selection and folding: own state unless controlled
  const ownSel = signal<string[]>([]);
  const sel = (): readonly string[] => (props.setValue ? val(props.value) ?? [] : props.value !== undefined ? val(props.value) ?? [] : ownSel());
  const writeSel = (keys: string[]): void => { if (props.setValue) props.setValue(keys); else ownSel.set(keys); };
  const mode = (): string => val(props.selection) ?? "none";
  const toggleSel = (k: string): void => {
    const cur = untrack(sel);
    writeSel(mode() === "single" ? (cur.includes(k) ? [] : [k]) : cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k]);
  };
  const ownFold = signal<string[]>([]);
  const folded = (): readonly string[] => (props.collapsed !== undefined ? val(props.collapsed) ?? [] : ownFold());
  const fold = (id: string): void => {
    const cur = untrack(folded), opening = cur.includes(id);
    const next = opening ? cur.filter((x) => x !== id) : [...cur, id];
    if (props.collapsed === undefined) ownFold.set(next);
    props.onCollapsedChange?.(next);
    if (opening && !still(props.motion)) queueMicrotask(() => {
      const rows = scroller.querySelectorAll<HTMLElement>(`[data-group-body="${id}"] > li`);
      rows.forEach((r, i) => { if (i < 12) play(r, [{ opacity: 0, transform: "translateY(-6px)" }, { opacity: 1, transform: "none" }], { duration: 200, delay: i * 18, easing: "out", fill: "backwards" }); });
    });
  };

  const sortGroup = uid("m-glist");
  const current = signal<string | null>(null);
  let scroller!: HTMLElement;
  const offs: (() => void)[] = [];

  const rowOf = (it: T, gid: string): unknown => {
    const k = keyOf(it), on = (): boolean => sel().includes(k);
    const selectable = mode() !== "none";
    const content = props.row ? props.row(it, { selected: on, group: gid })
      : h(ListRow, {
        class: "m-glist-row", size: () => val(props.size) ?? "md", title: titleOf(it), sub: props.sub ? props.sub(it) : field(it, "sub", "subtitle"),
        lead: props.lead ? props.lead(it) : field(it, "lead", "icon"), trail: props.trail ? props.trail(it) : field(it, "trail", "meta"),
        selected: selectable ? on : undefined,
        onClick: selectable || props.onOpen ? () => { if (selectable) toggleSel(k); props.onOpen?.(it); } : undefined,
      });
    return h("li", { class: () => cx("m-glist-item", on() && "is-selected"), "data-key": k },
      val(props.sortable) ? h("span", { class: "m-glist-grip", "aria-hidden": "true" }, h("span"), h("span"), h("span")) : null, content);
  };

  const groupOf = (g: ListGroup<T>): Element => {
    const bodyId = uid("m-glist-body");
    const isFolded = (): boolean => folded().includes(g.id);
    const title = props.groupTitle ? props.groupTitle(g.id, g.items) : g.title ?? g.id;
    const n = g.items.length;
    const head = val(props.collapsible) !== false
      ? h("button", { type: "button", class: "m-glist-toggle", "aria-expanded": () => String(!isFolded()), "aria-controls": bodyId, onClick: () => fold(g.id) },
        h("span", { class: "m-glist-title" }, title),
        val(props.counts) !== false ? h(Badge, { class: "m-glist-count", size: "xs", tone: "neutral", variant: "soft", count: n, ariaLabel: props.labels?.count?.(n) ?? t`${n} items` }) : null,
        h("span", { class: "m-glist-chevron", "aria-hidden": "true" }, glyph(chevronDown)))
      : [h("span", { class: "m-glist-title" }, title), val(props.counts) !== false ? h(Badge, { class: "m-glist-count", size: "xs", tone: "neutral", variant: "soft", count: n, ariaLabel: props.labels?.count?.(n) ?? t`${n} items` }) : null];
    const body = h("ul", { class: "m-glist-body", id: bodyId, "data-group-body": g.id, "data-sort-id": g.id, "aria-label": typeof title === "string" ? title : g.id, hidden: () => isFolded() }, g.items.map((it) => rowOf(it, g.id))) as HTMLElement;
    if (val(props.sortable)) offs.push(sortable(body, { group: sortGroup, id: g.id, items: "li[data-key]", handle: ".m-glist-grip", onDrop: (d) => props.onDrop?.(d), motion: props.motion }));
    return h("section", { class: () => cx("m-glist-group", isFolded() && "is-folded"), "data-group": g.id },
      h("h3", { class: "m-glist-head" }, head), body);
  };

  const list = (): unknown => {
    const gs = groups();
    void val(props.sortable); void mode(); void val(props.collapsible); void val(props.counts);
    return untrack(() => {
      for (const f of offs.splice(0)) f();
      if (!gs.some((g) => g.items.length)) return props.empty !== undefined ? props.empty : h(Empty, { size: "sm", title: props.labels?.empty ?? t`Nothing here yet` });
      return gs.map(groupOf);
    });
  };

  // the rail follows the scroll: the group whose header is at the top
  const onScroll = (): void => {
    const top = scroller.getBoundingClientRect().top;
    let at: string | null = null;
    for (const s of scroller.querySelectorAll<HTMLElement>(".m-glist-group")) { if (s.getBoundingClientRect().bottom > top + 1) { at = s.getAttribute("data-group"); break; } }
    if (at !== untrack(current)) current.set(at);
  };
  const jump = (letter: string): void => {
    const s = [...scroller.querySelectorAll<HTMLElement>(".m-glist-group")].find((x) => indexLetter(x.getAttribute("data-group") ?? "") === letter || x.getAttribute("data-group") === letter);
    if (!s) return;
    if (!scrollIntoArea(s, scroller, { smooth: !still(props.motion) })) s.scrollIntoView?.({ block: "start", behavior: still(props.motion) ? "auto" : "smooth" });
    current.set(s.getAttribute("data-group"));
    s.querySelector<HTMLElement>(".m-glist-toggle")?.focus({ preventScroll: true });
  };

  const root = h("div", { class: () => cx("m-glist", val(props.index) && "has-rail", val(props.class)) },
    h("div", {
      class: "m-glist-scroll", role: "region", tabindex: "-1", "aria-label": () => props.labels?.list ?? t`List`,
      style: () => ({ "max-block-size": val(props.height) ?? null }), onScroll, ref: (x: HTMLElement) => { scroller = x; },
    }, list),
    () => (val(props.index) ? h(IndexRail, {
      class: "m-glist-rail", available: () => groups().filter((g) => g.items.length).map((g) => indexLetter(g.id)),
      value: () => { const c = current(); return c ? indexLetter(c) : null; }, onPick: jump, motion: props.motion,
    }) : null)) as HTMLElement;

  const stop = rovingFocus(scroller, { orientation: "vertical", selector: ".m-glist-toggle, .m-glist-row" });
  effect(() => { void groups(); untrack(() => queueMicrotask(() => { if (scroller.isConnected !== false) onScroll(); })); });
  if (getOwner()) onCleanup(() => { stop(); for (const f of offs.splice(0)) f(); });
  return root;
}
