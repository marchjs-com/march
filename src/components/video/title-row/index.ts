// TitleRow (march/video): a titled horizontal row of TitleCards, the building block of a browse screen. As many cards
// as fit (responsive), a peek of the next one, previous / next buttons that page by a full view (smooth, scroll-snap),
// the page dashes at the top end, "Explore all", skeleton cards while loading and a staggered entrance when the row
// first comes into view. Grown cards are never clipped: the track keeps vertical room for them.
//
// Carousel (media/carousel) was not composed: it pages one slide at a time, allows 1–4 fixed slides per view, assumes
// a 16px gap, clips its track vertically and draws its own dots under the slides. Here: a scroll-snap track +
// IconButtons + PageDots, the same parts it is made of.
//
// Semantic pseudocode (docs/internal/semantic-map.md › 1; shared forms in brackets):
//   READ prop heading, titles, variant, perView, peek, seeAll, loading, card passthrough, labels, motion, class
//   STATE page, pages, per (cards per view from the width)       [observeSize()]
//   COMPOSE TitleCard, IconButton (previous / next), PageDots, Button (explore all), Skeleton
//   ON click previous / next → scroll by a full view (smooth, snapped)
//   FOCUS roving (arrows between cards, Home / End)                [roving()]
//   ANIMATE cards stagger in once visible                           [onVisible(), play()]
//   RESPECT reduced-motion / motion off                             [still(props.motion)]
//   MIRROR rtl  TRANSLATE labels  EMIT seeAll, card events
import "./title-row.css";
import { h } from "../../../dom/h.ts";
import { signal } from "../../../core/reactive.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, onVisible, isRtl, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { observeSize } from "../../../ui/observe.ts";
import { roving } from "../../../ui/focus.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Button } from "../../actions/button/index.ts";
import { PageDots } from "../../navigation/page-dots/index.ts";
import { Skeleton } from "../../feedback/skeleton/index.ts";
import { TitleCard, type VideoTitle, type TitleCardProps, type TitleCardVariant } from "../title-card/index.ts";
import { chevronLeft } from "../../../icons/glyphs/chevronLeft.ts";
import { chevronRight } from "../../../icons/glyphs/chevronRight.ts";
import type { Handler } from "../../../core/util.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** Own texts of TitleRow. @tr TitleRow'un kendi metinleri. */
export interface TitleRowLabels {
  previous?: string | undefined;
  next?: string | undefined;
  seeAll?: string | undefined;
  loading?: string | undefined;
  page?: ((n: number, count: number) => string) | undefined;
}

export interface TitleRowProps {
  /** The row's heading ("Trending now"). @tr Satırın başlığı ("Şu an popüler"). */
  heading?: MaybeFn<string | undefined>;
  /** Heading level (default 2). @tr Başlık düzeyi (varsayılan 2). */
  level?: 2 | 3 | 4 | undefined;
  /** The titles. @tr Başlıklar. */
  titles: MaybeFn<readonly VideoTitle[]>;
  /** Card look: default, continue (watched bars), top10 (rank numerals) or poster (2:3). @tr Kart görünümü: default, continue (izlenme çubukları), top10 (sıra rakamları) ya da poster (2:3). */
  variant?: MaybeFn<TitleCardVariant | undefined>;
  /** Cards per view: "auto" (default, from the width) or a number. @tr Görünümdeki kart sayısı: "auto" (varsayılan, genişlikten) ya da bir sayı. */
  perView?: MaybeFn<number | "auto" | undefined>;
  /** Show a peek of the next card (default true). @tr Sonraki kartın bir kısmını gösterir (varsayılan true). */
  peek?: MaybeFn<boolean | undefined>;
  /** Previous / next buttons (default true; shown on hover and focus). @tr Önceki / sonraki düğmeleri (varsayılan true; üzerine gelince ve odakta görünür). */
  arrows?: MaybeFn<boolean | undefined>;
  /** The page dashes at the top end (default true). @tr Üst uçtaki sayfa çizgileri (varsayılan true). */
  pager?: MaybeFn<boolean | undefined>;
  /** The "Explore all" link (default: shown when onSeeAll is given). @tr "Tümünü keşfet" bağlantısı (varsayılan: onSeeAll verilince görünür). */
  seeAll?: MaybeFn<boolean | undefined>;
  /** "Explore all" pressed. @tr "Tümünü keşfet"e basıldı. */
  onSeeAll?: Handler<[]> | undefined;
  /** Skeleton cards instead of titles. @tr Başlıklar yerine iskelet kartlar. */
  loading?: MaybeFn<boolean | undefined>;
  /** Play pressed on a card. @tr Bir kartta Oynat'a basıldı. */
  onPlay?: Handler<[title: VideoTitle]> | undefined;
  /** More info on a card (`el` is the card). @tr Bir kartta daha fazla bilgi (`el` kartın kendisi). */
  onInfo?: Handler<[title: VideoTitle, el: HTMLElement]> | undefined;
  /** Add to list toggled on a card. @tr Bir kartta listeye ekle değişti. */
  onAdd?: Handler<[on: boolean, title: VideoTitle]> | undefined;
  /** Like toggled on a card. @tr Bir kartta beğeni değişti. */
  onLike?: Handler<[on: boolean, title: VideoTitle]> | undefined;
  /** Whether a title is in the viewer's list. @tr Bir başlığın izleyicinin listesinde olup olmadığı. */
  inList?: ((id: string) => boolean) | undefined;
  /** Whether a title is liked. @tr Bir başlığın beğenilip beğenilmediği. */
  liked?: ((id: string) => boolean) | undefined;
  /** Other TitleCard props for every card (preview, actions, tags, expand, motion, labels…). @tr Her karta giden diğer TitleCard özellikleri (preview, actions, tags, expand, motion, labels…). */
  card?: Partial<Omit<TitleCardProps, "title" | "variant" | "rank">> | undefined;
  /** Entrance: "stagger" (default, cards slide in one after another when visible) or false. @tr Giriş: "stagger" (varsayılan, görününce kartlar sırayla kayarak gelir) ya da false. */
  motion?: MaybeFn<"stagger" | false | undefined>;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: TitleRowLabels | undefined;
  /** Extra class on the root. @tr Köke eklenen sınıf. */
  class?: ClassProp;
}

// the narrowest a card may get before one fewer fits, px (auto cards per view)
const MIN: Record<TitleCardVariant, number> = { default: 220, continue: 240, top10: 210, poster: 140 };

/** `<TitleRow heading="Trending now" titles={$trending} onInfo={(item, el) => openDetail(item, el)} />` */
export function TitleRow(props: TitleRowProps): Element {
  const L = props.labels ?? {};
  const variant = (): TitleCardVariant => val(props.variant) ?? "default";
  const page = signal(0), pages = signal(1), atEnd = signal(true), width = signal(0);
  let track!: HTMLElement;
  const list = (): readonly VideoTitle[] => val(props.titles) ?? [];
  const per = (): number => {
    const p = val(props.perView);
    if (typeof p === "number" && p > 0) return Math.floor(p);
    const w = width();
    return w ? Math.max(1, Math.min(8, Math.floor(w / MIN[variant()]))) : 5;
  };
  const items = (): HTMLElement[] => [...track.children] as HTMLElement[];
  const step = (): number => { const [a, b] = items(); return a && b ? Math.abs(b.offsetLeft - a.offsetLeft) : (a?.offsetWidth ?? 1); };
  const update = (): void => {
    if (!track) return;
    const n = items().length, k = Math.max(1, per());
    const left = Math.abs(track.scrollLeft || 0), max = Math.max(0, track.scrollWidth - track.clientWidth);
    const end = max <= 2 || left >= max - 2;
    pages.set(Math.max(1, Math.ceil(n / k)));
    atEnd.set(end);
    page.set(end ? pages.peek() - 1 : Math.min(pages.peek() - 1, Math.round(left / Math.max(1, step() * k))));
  };
  // a page is a full view: the first card of page i is card i × per (measured from the first card: RTL lands too)
  const goTo = (i: number): void => {
    const all = items(), first = all[0];
    if (!first) return;
    const target = all[Math.max(0, Math.min(all.length - 1, i * per()))] as HTMLElement;
    const smooth = !still(props.motion);
    track.scrollTo({ left: target.offsetLeft - first.offsetLeft, behavior: smooth ? "smooth" : "auto" });
    page.set(i);
  };
  const cardEls = (): HTMLElement[] => items().map((it) => it.firstElementChild as HTMLElement | null).filter((c): c is HTMLElement => !!c?.classList.contains("m-tcard"));
  // one tab stop: the active card is 0, the others -1 (arrows move between them)
  const stops = (active?: HTMLElement | null): void => {
    const cards = cardEls();
    const on = active && cards.includes(active) ? active : cards[0];
    for (const c of cards) c.setAttribute("tabindex", c === on ? "0" : "-1");
  };
  const onKeyDown = (e: KeyboardEvent): void => {
    const el = e.target as HTMLElement;
    if (!el.classList?.contains("m-tcard")) return;
    const cards = cardEls();
    const to = roving(e, cards, { horizontal: true, wrap: false });
    if (to) stops(to);
  };
  const onFocusIn = (e: FocusEvent): void => { const c = (e.target as HTMLElement).closest?.(".m-tcard") as HTMLElement | null; if (c) stops(c); };

  // the entrance: once the row is in view, the first view of cards slides in one after another
  const enter = (el: HTMLElement): void => {
    const m = val(props.motion);
    if (still(m)) return;
    el.classList.add("is-pending");
    onVisible(el, () => {
      const s = isRtl(el) ? -1 : 1, shown = items().slice(0, per() + 1);
      el.classList.remove("is-pending");
      shown.forEach((it, i) => play(it, [{ opacity: 0, transform: `translateX(${36 * s}px)` }, { opacity: 1, transform: "translateX(0px)" }],
        { duration: 560, delay: i * 70, easing: "expo", fill: "backwards" }));
    }, { threshold: 0.15 });
  };

  const cards = (): unknown => {
    const v = variant();
    if (val(props.loading)) {
      return Array.from({ length: per() + 1 }, () => h("div", { class: "m-trow-item m-trow-skel", role: "listitem" },
        h(Skeleton, { block: true, colors: "brand", class: cx("m-trow-skel-box", (v === "poster" || v === "top10") && "is-tall") })));
    }
    const c = props.card ?? {};
    return list().map((x, i) => h("div", { class: "m-trow-item", role: "listitem" },
      h(TitleCard, {
        ...c, title: x, variant: v, rank: v === "top10" ? i + 1 : undefined,
        inList: props.inList ? () => !!props.inList?.(x.id) : c.inList, liked: props.liked ? () => !!props.liked?.(x.id) : c.liked,
        onPlay: props.onPlay ?? c.onPlay, onInfo: props.onInfo ?? c.onInfo, onAdd: props.onAdd ?? c.onAdd, onLike: props.onLike ?? c.onLike,
      })));
  };

  const arrow = (dir: "prev" | "next"): unknown => h(IconButton, {
    class: `m-trow-arrow m-trow-${dir}`, icon: dir === "prev" ? chevronLeft : chevronRight, title: false,
    label: dir === "prev" ? L.previous ?? t`Previous` : L.next ?? t`Next`,
    disabled: () => (dir === "prev" ? page() <= 0 : atEnd()),
    onClick: () => goTo(dir === "prev" ? page.peek() - 1 : page.peek() + 1),
  });

  const heading = (): string | undefined => val(props.heading);
  const showSeeAll = (): boolean => val(props.seeAll) ?? !!props.onSeeAll;
  const headTag = `h${props.level ?? 2}`;
  return h("section", {
    class: () => cx("m-trow", `m-trow-${variant()}`, val(props.peek) === false && "is-nopeek", val(props.loading) && "is-loading", val(props.class)),
    "aria-label": () => heading() ?? null, "aria-busy": () => (val(props.loading) ? "true" : null),
    style: () => ({ "--m-trow-per": String(per()) }),
  },
  h("div", { class: "m-trow-head" },
    () => (heading() ? h(headTag, { class: "m-trow-heading" }, heading()) : null),
    () => (showSeeAll() ? h(Button, { variant: "link", size: "sm", class: "m-trow-all", iconEnd: chevronRight, onClick: () => props.onSeeAll?.() }, L.seeAll ?? t`Explore all`) : null),
    h("span", { class: "m-trow-gap" }),
    () => (val(props.pager) !== false && pages() > 1 && !val(props.loading)
      ? h(PageDots, { class: "m-trow-pager", count: pages, value: page, size: "sm", variant: "pill", labels: { status: L.page ?? ((n: number, c: number) => t`Page ${n} of ${c}`) } })
      : null),
  ),
  h("div", { class: "m-trow-viewport" },
    h("div", {
      class: "m-trow-track", role: "list", "aria-label": () => (val(props.loading) ? L.loading ?? t`Loading` : heading() ?? null),
      ref: (el: HTMLElement) => {
        track = el;
        observeSize(el, (s) => { width.set(s.width); queueMicrotask(update); });
        queueMicrotask(() => { stops(); update(); });
        enter(el);
      },
      onScroll: update, onKeyDown, onFocusIn,
    }, () => { const x = cards(); queueMicrotask(() => { if (track) { stops(); update(); } }); return x; }),
    () => (val(props.arrows) !== false && !val(props.loading) ? [arrow("prev"), arrow("next")] : null),
  ));
}
