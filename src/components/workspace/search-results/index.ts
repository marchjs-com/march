// SearchResults (march/workspace): a search page's results — the search field, type tabs with counts (FilterChipBar),
// saved searches, a count line, "Did you mean …?", the results with the query's words marked in their titles and
// snippets, a loading skeleton, an empty state with tips, and "Load more". The search itself is the app's: `onSearch`
// gets the (debounced) query, `results` / `loading` / `total` come back. "Did you mean" is given (`suggestion`) or
// worked out from a `vocabulary` (edit distance, accents and Turkish i folded). ArrowDown in the field moves into the
// results; the arrow keys walk them (one Tab stop).
import "./search-results.css";
import { signal, computed, effect, untrack, onCleanup, getOwner } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages, locale } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { formatCount } from "../../../ui/format.ts";
import { fold, distance, matchRanges } from "../../../core/text.ts";
import { rovingFocus } from "../../../behaviors/roving-focus/index.ts";
import { SearchBox } from "../../forms/search-box/index.ts";
import { ListRow } from "../../data/list-row/index.ts";
import { Chip } from "../../actions/chip/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Skeleton } from "../../feedback/skeleton/index.ts";
import { Empty } from "../../feedback/empty/index.ts";
import { FilterChipBar, type FilterOption } from "../filter-chip-bar/index.ts";
import { star } from "../../../icons/glyphs/star.ts";
import { search as searchIcon } from "../../../icons/glyphs/search.ts";
import type { IconProp } from "../../../icons/types.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One result. */
export interface SearchResult {
  id: string;
  title: string;
  /** A line or two of text around the hit. */
  snippet?: string | undefined;
  /** Opens as a link. */
  href?: string | undefined;
  /** Small text at the end (a date, a path, a size). */
  meta?: unknown;
  /** A leading icon or node. */
  icon?: IconProp;
  /** Its type (for the type tabs) or group (for `grouped`). */
  type?: string | undefined;
  group?: string | undefined;
}

/**
 * The query's words marked in a text: plain strings and `<mark class="m-search-hit">` nodes, matched without case,
 * accents or the Turkish dotted / dotless i (`highlight("İstanbul'da", "istanbul")`).
 */
export function highlight(text: string, query: string): unknown[] {
  const words = query.split(/\s+/).filter(Boolean);
  const ranges = words.flatMap((w) => matchRanges(text, w)).sort((a, b) => a[0] - b[0]);
  const out: unknown[] = [];
  let at = 0;
  for (const [s, e] of ranges) {
    if (s < at) continue;
    if (s > at) out.push(text.slice(at, s));
    out.push(h("mark", { class: "m-search-hit" }, text.slice(s, e)));
    at = e;
  }
  if (at < text.length) out.push(text.slice(at));
  return out;
}

/**
 * "Did you mean …": each word of the query replaced by the nearest word of `vocabulary` when it is close (edit distance
 * up to a third of its length) and the word itself is not known. Null when nothing changes.
 */
export function didYouMean(query: string, vocabulary: readonly string[]): string | null {
  const known = new Map(vocabulary.map((w) => [fold(w), w] as const));
  let changed = false;
  const words = query.trim().split(/\s+/).map((w) => {
    const f = fold(w);
    if (!f || known.has(f) || f.length < 3) return w;
    const max = Math.max(1, Math.floor(f.length / 3));
    let best: string | null = null, bestD = max + 1;
    for (const [k, orig] of known) { const d = distance(f, k, max); if (d < bestD) { bestD = d; best = orig; } }
    if (best) { changed = true; return best; }
    return w;
  });
  return changed ? words.join(" ") : null;
}

/** Own texts. */
export interface SearchResultsLabels {
  /** The results region's name (default "Search results"). */
  region?: string | undefined;
  /** The count line (default "128 results" / with time "128 results (0.32 s)"). */
  count?: ((total: number, ms?: number) => string) | undefined;
  /** The line before the suggestion (default "Did you mean"). */
  didYouMean?: string | undefined;
  /** The empty state's title (default "No results for “x”"). */
  empty?: ((query: string) => string) | undefined;
  /** Save button (default "Save search"), the saved row's name (default "Saved searches"). */
  save?: string | undefined;
  saved?: string | undefined;
  /** "Load more" and the field's placeholder (default "Search"). */
  more?: string | undefined;
  placeholder?: string | undefined;
  /** The type tabs' name (default "Result types") and the "All" tab. */
  types?: string | undefined;
  all?: string | undefined;
}

export interface SearchResultsProps {
  /** The query; with `setQuery` (`bind:query`) the field writes it. @tr Sorgu; `setQuery` ile (`bind:query`) alan yazar. */
  query?: MaybeFn<string | undefined>;
  /** Writes the query back (`bind:query`). @tr Sorguyu geri yazar (`bind:query`). */
  setQuery?: ((q: string) => void) | undefined;
  /** Called with the query to search (debounced while typing, at once on Enter, a suggestion or a saved search). @tr Aranacak sorguyla çağrılır (yazarken gecikmeli; Enter'da, öneride ya da kayıtlı aramada hemen). */
  onSearch?: Handler<[query: string]> | undefined;
  /** The results `{ id, title, snippet, href, meta, icon, type, group }`. @tr Sonuçlar `{ id, title, snippet, href, meta, icon, type, group }`. */
  results?: MaybeFn<readonly SearchResult[] | undefined>;
  /** Searching: a skeleton instead of the results. @tr Aranıyor: sonuçlar yerine iskelet. */
  loading?: MaybeFn<boolean | undefined>;
  /** How many results there are in all (default: the results' length). @tr Toplam sonuç sayısı (varsayılan: sonuçların uzunluğu). */
  total?: MaybeFn<number | undefined>;
  /** How long the search took, ms (shown in the count line). @tr Aramanın sürdüğü süre, ms (sayı satırında gösterilir). */
  took?: MaybeFn<number | undefined>;
  /** Type tabs `{ value, label, count }` (an "All" tab comes first). @tr Tür sekmeleri `{ value, label, count }` (önce "Tümü" sekmesi gelir). */
  types?: MaybeFn<readonly FilterOption[] | undefined>;
  /** The chosen type ("" for all); with `setType` (`bind:type`) controlled. @tr Seçili tür (tümü için ""); `setType` ile (`bind:type`) denetimli. */
  type?: MaybeFn<string | undefined>;
  /** Writes the type back (`bind:type`); without it, the results are filtered here by their `type`. @tr Türü geri yazar (`bind:type`); o yoksa sonuçlar burada `type`'larına göre süzülür. */
  setType?: ((type: string) => void) | undefined;
  /** Results under headers by their `group` (default false). @tr Sonuçlar `group`'larına göre başlıklar altında (varsayılan false). */
  grouped?: MaybeFn<boolean | undefined>;
  /** The "Did you mean" suggestion (wins over `vocabulary`). @tr "Bunu mu demek istediniz" önerisi (`vocabulary`'ye üstün gelir). */
  suggestion?: MaybeFn<string | null | undefined>;
  /** Known words: the suggestion is worked out from them. @tr Bilinen kelimeler: öneri bunlardan çıkarılır. */
  vocabulary?: MaybeFn<readonly string[] | undefined>;
  /** A suggestion was picked (default: it becomes the query and is searched). @tr Bir öneri seçildi (varsayılan: sorgu olur ve aranır). */
  onSuggest?: Handler<[query: string]> | undefined;
  /** Saved searches (chips under the field). @tr Kayıtlı aramalar (alanın altında çipler). */
  saved?: MaybeFn<readonly string[] | undefined>;
  /** Adds the "Save search" button; called with the query. @tr "Aramayı kaydet" düğmesini ekler; sorguyla çağrılır. */
  onSave?: Handler<[query: string]> | undefined;
  /** A saved search's remove button. @tr Kayıtlı aramanın kaldır düğmesi. */
  onRemoveSaved?: Handler<[query: string]> | undefined;
  /** More results exist: a "Load more" button calls `onMore`. @tr Daha çok sonuç var: "Daha fazla yükle" düğmesi `onMore`'u çağırır. */
  hasMore?: MaybeFn<boolean | undefined>;
  /** Load the next page. @tr Sonraki sayfayı yükle. */
  onMore?: Handler<[]> | undefined;
  /** A result without `href` was opened. @tr `href`'i olmayan bir sonuç açıldı. */
  onOpen?: Handler<[result: SearchResult]> | undefined;
  /** Your own result row. @tr Kendi sonuç satırın. */
  row?: ((r: SearchResult, query: string) => unknown) | undefined;
  /** Mark the query's words: true (default), false, or `(text, query) => nodes`. @tr Sorgunun kelimelerini işaretle: true (varsayılan), false ya da `(text, query) => nodes`. */
  highlight?: boolean | ((text: string, query: string) => unknown) | undefined;
  /** The search field at the top (default true). @tr Üstteki arama alanı (varsayılan true). */
  searchBox?: MaybeFn<boolean | undefined>;
  /** Shown in the empty state: tips, links. @tr Boş durumda gösterilir: ipuçları, bağlantılar. */
  tips?: unknown;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: SearchResultsLabels | undefined;
  /** false (or reduced motion): results appear without sliding in. @tr false (ya da azaltılmış hareket): sonuçlar kaymadan gelir. */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

/** Results of a search: `<SearchResults bind:query={$q} onSearch={run} results={$hits} loading={$busy} vocabulary={words} />`. */
export function SearchResults(props: SearchResultsProps): Element {
  const ownQ = signal(untrack(() => val(props.query)) ?? "");
  const query = (): string => (props.setQuery ? val(props.query) ?? "" : ownQ());
  if (!props.setQuery && props.query !== undefined) effect(() => { const q = val(props.query) ?? ""; untrack(() => ownQ.set(q)); });
  const writeQ = (q: string): void => { if (props.setQuery) props.setQuery(q); else ownQ.set(q); };
  const run = (q: string): void => { writeQ(q); props.onSearch?.(q); };
  const ownType = signal("");
  const type = (): string => (props.setType ? val(props.type) ?? "" : ownType());
  const all = computed(() => val(props.results) ?? []);
  const shown = computed(() => { const ty = type(); return !ty || props.setType ? all() : all().filter((r) => r.type === ty); });
  const total = (): number => val(props.total) ?? shown().length;
  const suggestion = computed(() => {
    const own = val(props.suggestion);
    if (own !== undefined) return own;
    const voc = val(props.vocabulary), q = query();
    return voc && q ? didYouMean(q, voc) : null;
  });
  const mark = (text: string | undefined): unknown => {
    if (!text) return text;
    const q = query();
    return props.highlight === false || !q ? text : typeof props.highlight === "function" ? props.highlight(text, q) : highlight(text, q);
  };
  let list!: HTMLElement, field: HTMLInputElement | undefined;

  const rowOf = (r: SearchResult): unknown => h("li", { class: "m-sres-item", "data-key": r.id },
    props.row ? props.row(r, query()) : h(ListRow, {
      class: "m-sres-row", align: "start", overflow: "wrap", lead: r.icon, title: mark(r.title), sub: r.snippet ? h("span", { class: "m-sres-snippet" }, mark(r.snippet)) : undefined, trail: r.meta,
      href: r.href, onClick: r.href ? undefined : () => props.onOpen?.(r),
    }));

  // the results slide in, a few at a time, each time a new list arrives
  effect(() => {
    void shown();
    untrack(() => {
      if (still(props.motion) || !list) return;
      queueMicrotask(() => list.querySelectorAll<HTMLElement>(".m-sres-item").forEach((el, i) => {
        if (i < 10) play(el, [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 240, delay: i * 30, easing: "out", fill: "backwards" });
      }));
    });
  });

  const results = (): unknown => {
    if (val(props.loading)) return h("div", { class: "m-sres-loading", "aria-busy": "true" }, [0, 1, 2].map(() => h(Skeleton, { lines: 2, shortLast: true, label: t`Loading results` })));
    const rs = shown(), q = query();
    if (!rs.length) return q ? h(Empty, { class: "m-sres-empty", icon: searchIcon, size: "sm", title: props.labels?.empty?.(q) ?? t`No results for “${q}”` }, props.tips) : null;
    if (!val(props.grouped)) return h("ul", { class: "m-sres-list" }, rs.map(rowOf));
    const groups = new Map<string, SearchResult[]>();
    for (const r of rs) { const g = r.group ?? ""; let x = groups.get(g); if (!x) groups.set(g, x = []); x.push(r); }
    return [...groups].map(([g, items]) => h("section", { class: "m-sres-group" }, g ? h("h3", { class: "m-sres-group-title" }, g) : null, h("ul", { class: "m-sres-list" }, items.map(rowOf))));
  };

  const root = h("div", { class: () => cx("m-sres", val(props.class)) },
    () => (val(props.searchBox) !== false ? h("div", { class: "m-sres-top" },
      h(SearchBox, {
        class: "m-sres-box", value: query, setValue: writeQ, onSearch: (q: string) => props.onSearch?.(q), label: () => props.labels?.placeholder ?? t`Search`, placeholder: () => props.labels?.placeholder ?? t`Search`,
        inputRef: (el: HTMLInputElement) => { field = el; },
        onKeyDown: (e: KeyboardEvent) => { if (e.key === "ArrowDown") { const first = list?.querySelector<HTMLElement>(".m-sres-row, [data-key] a, [data-key] button"); if (first) { e.preventDefault(); first.focus(); } } },
      }),
      props.onSave ? h(Button, { class: "m-sres-save", size: "sm", variant: "ghost", icon: star, disabled: () => !query().trim() || (val(props.saved) ?? []).includes(query().trim()), onClick: () => props.onSave?.(query().trim()) }, () => props.labels?.save ?? t`Save search`) : null) : null),
    () => {
      const saved = val(props.saved) ?? [];
      return saved.length ? h("div", { class: "m-sres-saved", role: "group", "aria-label": props.labels?.saved ?? t`Saved searches` },
        saved.map((s) => h(Chip, { size: "sm", icon: star, selected: () => query() === s, onClick: () => run(s), onRemove: props.onRemoveSaved ? () => props.onRemoveSaved?.(s) : undefined }, s))) : null;
    },
    () => {
      const ty = val(props.types);
      return ty?.length ? h(FilterChipBar, {
        class: "m-sres-types", multiple: false, clearAll: false, size: "sm", motion: props.motion === false ? false : undefined,
        options: [{ value: "", label: props.labels?.all ?? t`All`, count: all().length }, ...ty],
        value: () => type(), setValue: (v: string | null) => { const nv = v ?? ""; if (props.setType) props.setType(nv); else ownType.set(nv); },
        labels: { bar: props.labels?.types ?? t`Result types` },
      }) : null;
    },
    h("p", { class: "m-sres-count", "aria-live": "polite" }, () => {
      if (val(props.loading) || !query()) return "";
      const n = total(), ms = val(props.took);
      return props.labels?.count?.(n, ms) ?? (ms != null ? t`${formatCount(n, "full")} results (${new Intl.NumberFormat(locale(), { maximumFractionDigits: 2 }).format(ms / 1000)} s)` : t`${formatCount(n, "full")} results`);
    }),
    () => {
      const s = suggestion();
      return s && s !== query() && !val(props.loading) ? h("p", { class: "m-sres-suggest" }, props.labels?.didYouMean ?? t`Did you mean`, " ",
        h(Button, { class: "m-sres-suggest-btn", variant: "link", onClick: () => { if (props.onSuggest) props.onSuggest(s); else run(s); field?.focus(); } }, s), "?") : null;
    },
    h("div", { class: "m-sres-results", role: "region", "aria-label": () => props.labels?.region ?? t`Search results`, ref: (x: HTMLElement) => { list = x; } }, results),
    () => (val(props.hasMore) && !val(props.loading) ? h(Button, { class: "m-sres-more", variant: "secondary", block: true, onClick: () => props.onMore?.() }, () => props.labels?.more ?? t`Load more`) : null)) as HTMLElement;

  const stop = rovingFocus(list, { orientation: "vertical", wrap: false, selector: ".m-sres-row, .m-sres-item > a, .m-sres-item > button" });
  if (getOwner()) onCleanup(stop);
  return root;
}
