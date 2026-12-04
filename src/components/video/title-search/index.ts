// TitleSearch (march/video): the search screen of a streaming app. A SearchBox on top; while it is empty the "Top
// searches" chips wait under it; typing fills a grid of TitleCards that animate in, out and into their new places
// (FLIP on the motion engine). Local `titles` are ranked by the shared fuzzy ranking (Turkish İ/ı folded, typos
// forgiven); or give `search(q, signal)`: it runs debounced and an older request is aborted. Genre chips narrow the
// results. No results: an Empty with the query and the suggestions. The count is said politely.
//
// READ prop titles | search, value, genres, suggestions, minChars, variant, labels, motion, class
// STATE query (WRITE value), genre (WRITE genre), remote results, loading
// DERIVE results = rank(query, titles) filtered by genre        [rank()]
// REACT remote search, abort the older one                     [AbortController, onCleanup]
// COMPOSE SearchBox, Chip, TitleCard, Empty, LiveStatus, Skeleton
// EMIT pick, play, info, add, like
// ANIMATE list enter / exit / move   [animateList, loaded lazily] ; RESPECT reduced-motion [still(props.motion)]
// ARIA live result count             [LiveStatus] ; TRANSLATE text
import "./title-search.css";
import { h } from "../../../dom/h.ts";
import { For } from "../../../dom/for.ts";
import { signal, computed, effect, onCleanup, untrack } from "../../../core/reactive.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { model } from "../../../forms/util.ts";
import { rank, fold } from "../../../ui/fold.ts";
import { still } from "../../../motion/engine/parts.ts";
import { SearchBox } from "../../forms/search-box/index.ts";
import { Chip } from "../../actions/chip/index.ts";
import { Empty } from "../../feedback/empty/index.ts";
import { LiveStatus } from "../../feedback/live-status/index.ts";
import { Skeleton } from "../../feedback/skeleton/index.ts";
import { TitleCard, type VideoTitle } from "../title-card/index.ts";
import { search as searchIcon } from "../../../icons/glyphs/search.ts";
import type { Handler } from "../../../core/util.ts";
import tr from "./tr.ts";

messages("tr", tr);

export interface TitleSearchLabels {
  placeholder?: string; top?: string; genres?: string; all?: string; loading?: string; results?: string;
  noResults?: ((query: string) => string) | undefined; count?: ((n: number) => string) | undefined; tryThese?: string;
}

export interface TitleSearchProps {
  /** Titles searched here, ranked by the shared fuzzy ranking. @tr Burada aranan yapımlar, ortak bulanık sıralamayla dizilir. */
  titles?: MaybeFn<readonly VideoTitle[] | undefined>;
  /** Remote search instead of `titles`: debounced, the older request aborted through `signal`. @tr `titles` yerine uzak arama: gecikmeli, eski istek `signal` ile iptal edilir. */
  search?: ((query: string, signal: AbortSignal) => Promise<readonly VideoTitle[]>) | undefined;
  /** The query (`bind:value` works). @tr Sorgu (`bind:value` çalışır). */
  value?: MaybeFn<string | null | undefined>;
  /** Writes the query back (set by `bind:value`). @tr Sorguyu geri yazar (`bind:value` bunu verir). */
  setValue?: ((v: string) => void) | undefined;
  /** Placeholder (and name) of the search box. @tr Arama kutusunun yer tutucusu (ve adı). */
  placeholder?: MaybeFn<string | undefined>;
  /** Wait after typing, in ms (default 250). @tr Yazdıktan sonra bekleme, ms (varsayılan 250). */
  debounce?: number | undefined;
  /** Letters needed before searching (default 1). @tr Aramadan önce gereken harf sayısı (varsayılan 1). */
  minChars?: number | undefined;
  /** Chips shown while the box is empty ("Top searches"); a press searches it. @tr Kutu boşken gösterilen çipler ("Top searches"); basınca onu arar. */
  suggestions?: MaybeFn<readonly string[] | undefined>;
  /** Genre chips that narrow the results (matched against a title's tags). @tr Sonuçları daraltan tür çipleri (yapımın etiketleriyle eşleşir). */
  genres?: MaybeFn<readonly string[] | undefined>;
  /** The chosen genre (`bind:genre` works). @tr Seçilen tür (`bind:genre` çalışır). */
  genre?: MaybeFn<string | null | undefined>;
  /** Writes the genre back (set by `bind:genre`). @tr Türü geri yazar (`bind:genre` bunu verir). */
  setGenre?: ((v: string | null) => void) | undefined;
  /** Card look in the grid: "default" (wide) or "poster" (tall). @tr Izgaradaki kart görünümü: "default" (geniş) ya da "poster" (uzun). */
  variant?: MaybeFn<"default" | "poster" | undefined>;
  /** Cards grow on hover / focus (TitleCard expand). Default true. @tr Kartlar üzerine gelince / odakta büyür (TitleCard expand). Varsayılan true. */
  expand?: MaybeFn<boolean | undefined>;
  /** The result count line. Default true. @tr Sonuç sayısı satırı. Varsayılan true. */
  count?: MaybeFn<boolean | undefined>;
  /** Most results shown (default 60). @tr En çok gösterilen sonuç (varsayılan 60). */
  limit?: number | undefined;
  /** A card is pressed (or Enter on it). @tr Bir karta basıldı (ya da üstünde Enter). */
  onPick?: Handler<[title: VideoTitle, el: HTMLElement]> | undefined;
  /** A card's Play. @tr Bir kartın Oynat'ı. */
  onPlay?: Handler<[title: VideoTitle]> | undefined;
  /** A card's More info (and a press). @tr Bir kartın Daha fazla bilgi'si (ve basış). */
  onInfo?: Handler<[title: VideoTitle, el: HTMLElement]> | undefined;
  /** A card's My List toggle. @tr Bir kartın Listem düğmesi. */
  onAdd?: Handler<[on: boolean, title: VideoTitle]> | undefined;
  /** A card's Like. @tr Bir kartın Beğen'i. */
  onLike?: Handler<[on: boolean, title: VideoTitle]> | undefined;
  /** Motion of the grid: "pop" (default), "fade", "rise" or false. @tr Izgara hareketi: "pop" (varsayılan), "fade", "rise" ya da false. */
  motion?: MaybeFn<"pop" | "fade" | "rise" | false | undefined>;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: TitleSearchLabels | undefined;
  /** Extra class on the root. @tr Köke eklenen sınıf. */
  class?: ClassProp;
}

const has = (x: VideoTitle, g: string | null): boolean => !g || (x.tags ?? []).some((tag) => fold(tag) === fold(g));

/** `<TitleSearch titles={catalog} suggestions={["Space", "Comedy"]} genres={["Drama", "Kids"]} onInfo={(x, el) => open(x, el)} />` */
export function TitleSearch(props: TitleSearchProps): Element {
  const L = (): TitleSearchLabels => props.labels ?? {};
  const [query, setQuery] = model<string>(props, "");
  const [genre, setGenre] = model<string | null>(props, null, "genre");
  const q = (): string => String(query() ?? "").trim();
  const enough = (): boolean => q().length >= (props.minChars ?? 1);
  const remote = signal<readonly VideoTitle[]>([]);
  const loading = signal(false);
  const limit = props.limit ?? 60;

  // remote: one request at a time, the older one aborted
  if (props.search) {
    let ctrl: AbortController | null = null;
    onCleanup(() => ctrl?.abort());
    effect(() => {
      const s = q(), ok = enough();
      untrack(() => {
        ctrl?.abort(); ctrl = null;
        if (!ok) { remote.set([]); loading.set(false); return; }
        const c = (ctrl = new AbortController());
        loading.set(true);
        props.search!(s, c.signal).then((r) => { if (ctrl === c) { remote.set(r); loading.set(false); } },
          () => { if (ctrl === c) { remote.set([]); loading.set(false); } });
      });
    });
  }
  const results = computed<readonly VideoTitle[]>(() => {
    const g = genre();
    if (!enough() && !g) return [];
    const base = props.search ? (enough() ? remote() : []) : enough()
      ? rank(q(), val(props.titles) ?? [], (x) => ({ title: x.title, keywords: [...(x.tags ?? []), x.synopsis ?? ""] })).map((r) => r.item)
      : val(props.titles) ?? [];
    return base.filter((x) => has(x, g)).slice(0, limit);
  });
  const idle = (): boolean => !enough() && !genre();
  const busy = (): boolean => loading() && !results().length;
  const none = (): boolean => !idle() && !loading() && !results().length;
  const say = (): string => {
    if (idle() || loading()) return "";
    const n = results().length;
    if (!n) return L().noResults ? L().noResults!(q()) : t`No results for “${q()}”`;
    return L().count ? L().count!(n) : n === 1 ? t`1 title` : t`${n} titles`;
  };

  const chips = (words: readonly string[]): unknown => h("div", { class: "m-tsearch-chips", role: "list" },
    words.map((w) => h("span", { role: "listitem" }, h(Chip, { class: "m-tsearch-suggest", icon: searchIcon, onClick: () => setQuery(w), children: w }))));

  // the grid stays mounted, so its children can animate in, out and into their new places
  let off: (() => void) | null = null, alive = true;
  onCleanup(() => { alive = false; off?.(); });
  const grid = h("ul", {
    class: () => cx("m-tsearch-grid", `m-tsearch-${val(props.variant) ?? "default"}`), "aria-label": () => L().results ?? t`Results`,
    ref: (el: HTMLElement) => {
      if (still(props.motion)) return;
      const m = val(props.motion);
      void import("../../../motion/list.ts").then((x) => {
        if (alive) off = x.animateList(el, { enter: m === "fade" ? "fade" : m === "rise" ? "rise" : "pop", exit: "scale", stagger: 30, duration: 380 });
      });
    },
  },
  h(For<VideoTitle>, { each: results, key: "id", children: (x) => h("li", { class: "m-tsearch-item" },
    h(TitleCard, {
      title: x, variant: () => val(props.variant) ?? "default", expand: () => val(props.expand) !== false,
      motion: () => (still(props.motion) ? false : undefined),
      onPlay: (v: VideoTitle) => props.onPlay?.(v), onAdd: (on: boolean, v: VideoTitle) => props.onAdd?.(on, v), onLike: (on: boolean, v: VideoTitle) => props.onLike?.(on, v),
      onInfo: (v: VideoTitle, el: HTMLElement) => { props.onPick?.(v, el); props.onInfo?.(v, el); },
    })) }));

  return h("div", { class: () => cx("m-tsearch", val(props.class)), "aria-busy": () => (loading() ? "true" : null) },
    h(SearchBox, {
      class: "m-tsearch-box", value: () => query() ?? "", setValue: (v: string) => setQuery(v), debounce: props.debounce ?? 250,
      placeholder: () => val(props.placeholder) ?? L().placeholder ?? t`Titles, people, genres`,
    }),
    () => {
      const gs = val(props.genres) ?? [];
      if (!gs.length) return null;
      return h("div", { class: "m-tsearch-genres", role: "group", "aria-label": L().genres ?? t`Genres` },
        h(Chip, { class: "m-tsearch-genre", selected: () => !genre(), onClick: () => setGenre(null), children: L().all ?? t`All` }),
        gs.map((g) => h(Chip, { class: "m-tsearch-genre", selected: () => genre() === g, onClick: () => setGenre(genre() === g ? null : g), children: g })));
    },
    () => {
      const sg = val(props.suggestions) ?? [];
      return idle() && sg.length ? h("section", { class: "m-tsearch-top" },
        h("h2", { class: "m-tsearch-heading" }, L().top ?? t`Top searches`), untrack(() => chips(sg))) : null;
    },
    () => (busy() ? h("div", { class: "m-tsearch-loading" },
      Array.from({ length: 6 }, () => h(Skeleton, { block: true, height: "lg", class: "m-tsearch-skel", label: L().loading ?? t`Loading results` }))) : null),
    () => {
      if (!none()) return null;
      const sg = untrack(() => val(props.suggestions) ?? []);
      return h(Empty, { class: "m-tsearch-empty", icon: searchIcon, title: say(),
        children: sg.length ? [h("p", { class: "m-tsearch-try" }, L().tryThese ?? t`Try one of these:`), chips(sg)] : undefined });
    },
    grid,
    // one stable live region (re-creating it would drop announcements); hidden on screen while the Empty says it
    h(LiveStatus, { class: () => cx("m-tsearch-count", (none() || val(props.count) === false) && "m-sr-only"), text: say }));
}
