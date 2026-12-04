// IconPicker (march/ui): choose an icon. A button shows the chosen icon and its name; it opens a panel with a search
// (by name, Turkish or English words), filter chips (arrows, files, media, messages, people, layout, filled) and a grid
// of every icon. Composed of Dropdown, SearchBox, Chip, IconButton, Spinner and Empty. The value is the icon's export
// name ("plus"); `icons` takes another set (default: every built-in icon). `packs` adds icon sets (Lucide, Tabler…) as
// chips above the grid, several at once: a set loads when it is first chosen (its `load`), and a value from it is
// "id:name" ("lucide:arrow-left"). The filter chips combine too (arrows or files). The grid draws its icons a page at a
// time, the next page as it is scrolled to the end. The search ranks through the search hub (score: typo tolerant,
// Turkish İ / ı folded) over the name and English / Turkish synonyms ("çöp" finds trash, "ev" finds home), loaded with
// the first search; recently picked icons sit above the grid (remembered, your own store, or off).
import "./icon-picker.css";
import { signal, computed, effect, untrack, type Signal } from "../../../core/reactive.ts";
import { score, fold } from "../../../ui/fold.ts";
import { persisted } from "../../../managers/storage/index.ts";
import { SectionLabel } from "../../typography/section-label/index.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, icon, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { ICONS } from "../../../icons/catalog.ts";
import type { IconDef } from "../../../icons/svg.ts";
import { Dropdown } from "../../actions/menu/index.ts";
import { SearchBox } from "../search-box/index.ts";
import { Chip } from "../../actions/chip/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Empty } from "../../feedback/empty/index.ts";
import { Spinner } from "../../feedback/spinner/index.ts";
import tr from "./tr.ts";
import type { Handler } from "../../../core/util.ts";

messages("tr", tr);

/** A filter of the panel: its label and the icon names it keeps. */
export interface IconGroup { id: string; label: MaybeFn<string>; match: RegExp | ((name: string, def: IconDef) => boolean) }
/** The filter chips IconPicker shows by default (arrows, files, media, messages, people, layout, filled); start from it to build your own `groups` list. */
export const ICON_GROUPS: readonly IconGroup[] = [
  { id: "arrows", label: () => t`Arrows`, match: /arrow|chevron|corner|undo|redo|refresh|rotate/i },
  { id: "files", label: () => t`Files`, match: /file|folder|archive|save|download|upload|clipboard|copy|book/i },
  { id: "media", label: () => t`Media`, match: /play|pause|step|music|video|image|camera|mic|volume|film|monitor/i },
  { id: "messages", label: () => t`Messages`, match: /mail|message|phone|bell|send|chat|inbox|share|at/i },
  { id: "people", label: () => t`People`, match: /user|heart|smile|thumb|award|star/i },
  { id: "layout", label: () => t`Layout`, match: /layout|panel|column|grid|sidebar|list|table|layers|maximize|minimize/i },
  { id: "filled", label: () => t`Filled`, match: (_n, d) => !!d.fill },
];

/** An icon set to choose from besides `icons`: loaded on first use; a value from it is "id:name". */
export interface IconPickerPack { id: string; label: MaybeFn<string>; count?: number | undefined; load: () => Promise<Readonly<Record<string, IconDef>>> }

export interface IconPickerProps {
  /** The chosen icon's name (a signal, a value or an accessor); null: none. @tr Seçilen ikonun adı (sinyal, değer ya da erişimci); null: yok. */
  value?: Signal<string | null> | MaybeFn<string | null | undefined>;
  /** Sets the bound value (`bind:value` passes it). @tr Bağlı değeri yazar (`bind:value` verir). */
  setValue?: Handler<[name: string | null]> | undefined;
  /** Called with the chosen icon's name (null for none). @tr Seçilen ikonun adıyla çağrılır (yoksa null). */
  onChange?: Handler<[name: string | null]> | undefined;
  /** The icons to choose from (default every built-in icon). @tr Seçilebilecek ikonlar (varsayılan: tüm yerleşik ikonlar). */
  icons?: Readonly<Record<string, IconDef>> | undefined;
  /** More icon sets, chosen above the grid and loaded when first chosen (or when the value names one). @tr Izgaranın üstünden seçilen, ilk seçildiğinde (ya da değer onlardan birini adlandırınca) yüklenen ek ikon setleri. */
  packs?: readonly IconPickerPack[] | undefined;
  /** The name of `icons` in the set list (default "March"). @tr Set listesinde `icons`'un adı (varsayılan "March"). */
  setLabel?: MaybeFn<string | undefined>;
  /** Icons drawn at once; scrolling to the end of the grid draws as many more (default 240). @tr Bir kerede çizilen ikon sayısı; ızgaranın sonuna kaydırınca bir o kadar daha çizilir (varsayılan 240). */
  pageSize?: number | undefined;
  /** The filter chips (default ICON_GROUPS); false: none. @tr Süzgeç chip'leri (varsayılan ICON_GROUPS); false: yok. */
  groups?: readonly IconGroup[] | false | undefined;
  /** The panel right in the page instead of behind a button (a sidebar, a form section). @tr Panel bir düğmenin arkası yerine doğrudan sayfada (kenar çubuğu, form bölümü). */
  inline?: boolean | undefined;
  /** A "No icon" choice (default true). @tr "No icon" seçeneği (varsayılan true). */
  none?: boolean | undefined;
  /** Accessible name of the button and the panel (default "Icon"). @tr Düğmenin ve panelin erişilebilir adı (varsayılan "Icon"). */
  label?: MaybeFn<string | undefined>;
  /** Placeholder of the search field (default "Search icons"). @tr Arama alanının yer tutucusu (varsayılan "Search icons"). */
  placeholder?: MaybeFn<string | undefined>;
  /** Size of the button: `sm` (default) or `md`. @tr Düğmenin boyutu: `sm` (varsayılan) ya da `md`. */
  size?: "sm" | "md" | undefined;
  /** Search text the panel starts with (and follows when it changes): a deep link, a suggestion. @tr Panelin başladığı arama metni (değişince onu izler): derin bağlantı, öneri. */
  query?: MaybeFn<string | undefined>;
  /** Search words: true (default: the built-in English and Turkish synonyms, loaded with the first search), false, your own lines ("trash|delete|çöp") or a loader of them. @tr Arama sözcükleri: true (varsayılan: ilk aramada yüklenen yerleşik İngilizce ve Türkçe eş anlamlılar), false, kendi satırların ("trash|delete|çöp") ya da onları yükleyen bir fonksiyon. */
  synonyms?: boolean | readonly string[] | (() => Promise<readonly string[]>) | undefined;
  /** More search words for single icons, by name: `{ rocket: "launch roket" }`. @tr Tek tek ikonlar için ek arama sözcükleri, ada göre: `{ rocket: "launch roket" }`. */
  keywords?: Readonly<Record<string, string>> | undefined;
  /** Recently picked icons shown above the grid (default 8; 0: none). @tr Izgaranın üstünde gösterilen son seçilen ikonlar (varsayılan 8; 0: yok). */
  recent?: number | undefined;
  /** Your own store of recently picked icons (a signal of values); default: remembered under `storageKey`. @tr Son seçilen ikonların kendi deposu (değer sinyali); varsayılan: `storageKey` altında hatırlanır. */
  recents?: Signal<string[]> | undefined;
  /** Where recent icons are remembered (default "icons"); false: only while the page is open. @tr Son ikonların hatırlandığı anahtar (varsayılan "icons"); false: yalnız sayfa açıkken. */
  storageKey?: string | false | undefined;
  /** Extra CSS classes on the root element. @tr Kök öğeye eklenen CSS sınıfları. */
  class?: ClassProp;
}

const words = (name: string): string => name.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/-/g, " ").toLowerCase();

// a pack's icons, loaded once for the page (every picker shares them)
const loaded = signal<Readonly<Record<string, Readonly<Record<string, IconDef>>>>>({});
const loading = new Map<string, Promise<unknown>>();
// packs whose load failed: shown as an error, not as loading forever (not retried on the page)
const failed = signal<readonly string[]>([]);
const ensure = (pack: IconPickerPack): void => {
  if (loaded.peek()[pack.id] || loading.has(pack.id) || failed.peek().includes(pack.id)) return;
  loading.set(pack.id, Promise.resolve().then(pack.load).then((set) => loaded.set({ ...loaded.peek(), [pack.id]: set }), () => failed.set([...failed.peek(), pack.id])).finally(() => loading.delete(pack.id)));
};
/** Synonym lines → folded word → the folded words of every line holding it. */
function indexSynonyms(lines: readonly string[]): Map<string, string> {
  const m = new Map<string, string>();
  for (const line of lines) {
    const f = fold(line.split("|").join(" "));
    for (const w of new Set(f.split(" "))) if (w) m.set(w, m.has(w) ? `${m.get(w)} ${f}` : f);
  }
  return m;
}
// the built-in synonyms: loaded once for the page, with the first search
let builtIn: Promise<Map<string, string>> | null = null;
const loadBuiltIn = (): Promise<Map<string, string>> => (builtIn ??= import("./synonyms.ts").then((m) => indexSynonyms(m.ICON_SYNONYMS)));

/** "lucide:arrow-left" → ["lucide", "arrow-left"]; a name of `icons` → ["", name]. */
const split = (v: string): [string, string] => { const i = v.indexOf(":"); return i < 0 ? ["", v] : [v.slice(0, i), v.slice(i + 1)]; };

/**
 * Lets a person choose an icon: a button shows the chosen icon and opens a panel with a search, filter chips and a grid
 * of icons (or the panel right in the page with `inline`). The value is the icon's name, e.g. "plus", or "id:name" for an
 * icon from one of the `packs`. `<IconPicker value={$icon} onChange={(n) => $icon = n} />`
 */
export function IconPicker(props: IconPickerProps): unknown {
  const base = props.icons ?? ICONS;
  const packs = props.packs ?? [];
  const step = props.pageSize ?? 240;
  const own = signal<string | null>(null);
  const value = (): string | null => {
    const v = props.value as unknown;
    if (v === undefined) return own();
    const x = typeof v === "function" ? (v as () => unknown)() : v;
    // only a name counts (a tool handing over an icon object or a number must not throw on split)
    return typeof x === "string" ? x : null;
  };
  const keep = props.recent ?? 8;
  const recents = props.recents ?? (props.storageKey === false ? signal<string[]>([]) : persisted<string[]>(`${props.storageKey ?? "icons"}.recent`, []));
  const pick = (n: string | null): void => {
    const v = props.value as { set?: (x: string | null) => void } | undefined;
    if (typeof v?.set === "function") v.set(n); else if (props.value === undefined) own.set(n);
    props.setValue?.(n);
    if (n && keep > 0) recents.set([n, ...untrack(recents).filter((x) => x !== n)].slice(0, keep));
    props.onChange?.(n);
  };
  // search words: the built-in synonyms (or yours), indexed once, loaded with the first search
  const synonyms = signal<Map<string, string> | null>(null);
  let asked = false;
  const wantSynonyms = (): void => {
    if (asked || props.synonyms === false) return;
    asked = true;
    const s = props.synonyms;
    const p = Array.isArray(s) ? Promise.resolve(indexSynonyms(s)) : typeof s === "function" ? (s as () => Promise<readonly string[]>)().then(indexSynonyms) : loadBuiltIn();
    p.then((m) => synonyms.set(m), () => undefined);
  };
  /** What an icon is found by besides its name: its synonyms and own keywords. */
  const extra = (n: string, syn: Map<string, string> | null): string => {
    let k = props.keywords?.[n] ?? "";
    if (syn) for (const w of fold(words(n)).split(" ")) { const s = syn.get(w); if (s) k += ` ${s}`; }
    return k;
  };
  /** The icon a value names (a pack's once it is loaded; asking loads it). */
  const defOf = (v: string): IconDef | undefined => {
    const [id, n] = split(v);
    if (!id) return base[n];
    const p = packs.find((x) => x.id === id);
    if (p) ensure(p);
    return loaded()[id]?.[n];
  };
  // the sets shown ("" is `icons`; several at once): the value's own at first
  const first = split(value() ?? "")[0];
  const setIds = signal<string[]>([packs.some((p) => p.id === first) ? first : ""]);
  /** A set's icons, or null while it loads (choosing a pack loads it). */
  const iconsOf = (id: string): Readonly<Record<string, IconDef>> | null => {
    const p = packs.find((x) => x.id === id);
    if (!p) return base;
    ensure(p);
    return loaded()[p.id] ?? (failed().includes(p.id) ? {} : null);
  };
  /** Every chosen set is there (none is still loading). */
  const ready = (): boolean => setIds().every((id) => iconsOf(id) !== null);
  const q = signal(untrack(() => val(props.query) ?? "")), chosenGroups = signal<string[]>([]), limit = signal(step);
  effect(() => { const x = val(props.query); if (x != null) untrack(() => q.set(x)); });
  const groups = props.groups === false ? [] : props.groups ?? ICON_GROUPS;
  /** The icons that fit: of every chosen set (in the chips' order), in any chosen filter, holding the search (best match first). */
  const shown = computed((): { v: string; n: string; d: IconDef }[] => {
    const needle = q().trim(), gs = groups.filter((x) => chosenGroups().includes(x.id)), out: { v: string; n: string; d: IconDef; s: number }[] = [];
    if (needle) wantSynonyms();
    const syn = needle ? synonyms() : null;
    for (const id of setIds()) {
      const icons = iconsOf(id);
      if (!icons) continue;
      for (const n of Object.keys(icons)) {
        const d = icons[n] as IconDef;
        if (gs.length && !gs.some((g) => (typeof g.match === "function" ? g.match(n, d) : g.match.test(n)))) continue;
        // the search hub: the name's words first, then the export name, the drawn name, its translation and the synonyms
        const s = needle ? score(needle, words(n), [n, d.name ?? "", t(words(n)), extra(n, syn)]) : 1;
        if (s <= 0) continue;
        out.push({ v: id ? `${id}:${n}` : n, n, d, s });
      }
    }
    // a stable sort: equal scores keep the catalogue's order
    return needle ? out.map((x, i) => ({ x, i })).sort((a, b) => b.x.s - a.x.s || a.i - b.i).map((r) => r.x) : out;
  });
  // a new search, filter or set starts at the first page again
  const restart = (): void => { limit.set(step); };
  /** Add or take out a chip's value (a set: at least one stays). */
  const toggle = (list: typeof setIds, v: string, keepOne: boolean): void => {
    const now = list.peek(), on = now.includes(v);
    if (on && keepOne && now.length === 1) return;
    list.set(on ? now.filter((x) => x !== v) : [...now, v]);
    restart();
  };
  const name = (): string => { const v = value(); return v ? words(split(v)[1]) : t`No icon`; };
  const trigger = [() => { const v = value(), d = v ? defOf(v) : undefined; return d ? icon(d, "m-icon m-ipk-cur") : h("span", { class: "m-ipk-none", "aria-hidden": "true" }); }, h("span", { class: "m-ipk-name" }, name)];
  // the next page when the grid is scrolled near its end
  const more = (e: Event): void => {
    const el = e.currentTarget as HTMLElement;
    if (limit.peek() < shown().length && el.scrollTop + el.clientHeight >= el.scrollHeight - 48) limit.set(limit.peek() + step);
  };
  const sets = (): { value: string; label: string }[] => [
    { value: "", label: `${val(props.setLabel) ?? "March"} (${Object.keys(base).length})` },
    ...packs.map((p) => ({ value: p.id, label: p.count ? `${val(p.label)} (${p.count})` : val(p.label) })),
  ];
  const grid = (close: (refocus?: boolean) => void): unknown => {
    if (!shown().length && !ready()) return h("div", { class: "m-ipk-loading" }, h(Spinner, { size: "sm", label: () => t`Loading icons` }));
    if (!shown().length) return h(Empty, { size: "sm", title: () => (setIds().some((id) => failed().includes(id)) ? t`Icons could not be loaded` : t`No icon matches`) });
    // a group of toggle buttons (aria-pressed), not a listbox: its children are buttons, not options
    return h("div", { class: "m-ipk-grid", role: "group", "aria-label": () => val(props.label) ?? t`Icon`, onScroll: more },
      props.none === false ? null : h(IconButton, { class: "m-ipk-item m-ipk-off", label: () => t`No icon`, pressed: () => value() === null, onClick: () => { pick(null); close(true); } }, h("span", { class: "m-ipk-none", "aria-hidden": "true" })),
      () => shown().slice(0, limit()).map(({ v, n, d }) => h(IconButton, { class: "m-ipk-item", icon: d, label: words(n), pressed: () => value() === v, onClick: () => { pick(v); close(true); } })));
  };
  // the recently picked icons, above the grid while nothing narrows it (a pack's only once that pack is loaded)
  const recentRow = (close: (refocus?: boolean) => void): unknown => {
    if (keep <= 0 || q().trim() || chosenGroups().length) return null;
    const list = recents().slice(0, keep).flatMap((v) => { const [id, n] = split(v), d = id ? loaded()[id]?.[n] : base[n]; return d ? [{ v, n, d }] : []; });
    if (!list.length) return null;
    return h("div", { class: "m-ipk-recent", role: "group", "aria-label": () => t`Recent` },
      h(SectionLabel, { as: "span", size: "sm", class: "m-ipk-recent-label" }, () => t`Recent`),
      h("div", { class: "m-ipk-recent-row" }, list.map(({ v, n, d }) => h(IconButton, { class: "m-ipk-ritem", icon: d, label: words(n), pressed: () => value() === v, onClick: () => { pick(v); close(true); } }))));
  };
  const panel = (close: (refocus?: boolean) => void, cls?: unknown): Element => h("div", { class: cx("m-ipk", cls as string), role: "group", "aria-label": () => val(props.label) ?? t`Icon` },
      packs.length ? h("div", { class: "m-ipk-sets", role: "group", "aria-label": () => t`Icon set` },
        sets().map((x) => h(Chip, { size: "sm", selected: () => setIds().includes(x.value), onClick: () => toggle(setIds, x.value, true) }, x.label))) : null,
      h(SearchBox, { value: q, size: "sm", placeholder: () => val(props.placeholder) ?? t`Search icons`, label: () => t`Search icons`, debounce: 0, onSearch: restart }),
      groups.length ? h("div", { class: "m-ipk-groups", role: "group", "aria-label": () => t`Filter` },
        groups.map((g) => h(Chip, { size: "sm", selected: () => chosenGroups().includes(g.id), onClick: () => toggle(chosenGroups, g.id, false) }, () => val(g.label)))) : null,
      () => recentRow(close),
      () => { shown(); ready(); return grid(close); },
      h("p", { class: "m-ipk-count", "aria-live": "polite" }, () => (ready() ? t`${shown().length} icons` : t`Loading icons`))) as Element;
  if (props.inline) return panel(() => undefined, cx("m-ipk-inline", val(props.class)));
  return h(Dropdown, {
    trigger, variant: "secondary", size: props.size ?? "sm", label: () => `${val(props.label) ?? t`Icon`}: ${name()}`, placement: "bottom-start",
    class: cx("m-ipk-btn", val(props.class)), panelClass: "m-ipk-panel",
    children: (close: (refocus?: boolean) => void) => panel(close),
  });
}
