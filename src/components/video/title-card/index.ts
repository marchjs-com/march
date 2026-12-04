// TitleCard (march/video): one title in a browse row. At rest a cover (16:9, or a 2:3 poster), an optional watched bar
// (continue watching) and an optional big outlined rank numeral (top 10). Hovered for a moment (an intent delay) or
// focused from the keyboard, it grows on the motion engine (transform only, above its neighbours; a card at the edge
// grows inward), plays the title's silent preview and reveals a panel: round Play / Add to list / Like / More info
// buttons, the age rating, run time or seasons, quality, match and the genres. Every text, part and motion is optional.
//
// Semantic pseudocode (docs/internal/semantic-map.md › 1; shared forms in brackets):
//   READ prop title, variant, rank, expand, preview, actions, parts, motion, labels, locked, class
//   STATE open = hover after the intent delay OR keyboard focus        [later(), onPointerEnter]
//   COMPOSE Picture, Overlay (silent preview), Progress, IconButton, LikeButton, AgeBadge
//   ON key Enter → EMIT info ; ON key p → EMIT play ; ON key Escape → close
//   ANIMATE grow (scale from the edge inward, edges from the rects: RTL mirrors by itself)   [play()]
//   RESPECT reduced-motion / motion off                                [still(props.motion)]
//   ROLE group  ARIA label = title + tags
//   TRANSLATE labels  FORMAT duration (h / min)  EMIT play, add, like, info
import "./title-card.css";
import { h } from "../../../dom/h.ts";
import { signal, computed } from "../../../core/reactive.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, later, glyph, clamp, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { hasPart } from "../../../ui/parts.ts";
import { play, type Played } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { Picture } from "../../media/picture/index.ts";
import { Overlay } from "../../media/overlay/index.ts";
import { Progress } from "../../feedback/progress/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { LikeButton } from "../../social/like-button/index.ts";
import { AgeBadge } from "../age-badge/index.ts";
import { play as playIcon } from "../../../icons/glyphs/play.ts";
import { plus } from "../../../icons/glyphs/plus.ts";
import { check } from "../../../icons/glyphs/check.ts";
import { chevronDown } from "../../../icons/glyphs/chevronDown.ts";
import { lock } from "../../../icons/glyphs/lock.ts";
import type { Handler } from "../../../core/util.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A title of a streaming catalogue (film or series). @tr Bir yayın kataloğundaki başlık (film ya da dizi). */
export interface VideoTitle {
  /** Stable id. @tr Kalıcı kimlik. */
  id: string;
  /** The name. @tr Adı. */
  title: string;
  /** 16:9 cover image URL. @tr 16:9 kapak görseli adresi. */
  image: string;
  /** 2:3 poster image URL. @tr 2:3 afiş görseli adresi. */
  poster?: string | undefined;
  /** Title logo image (transparent PNG / SVG). @tr Başlık logosu görseli (saydam PNG / SVG). */
  logo?: string | undefined;
  /** Silent preview video URL. @tr Sessiz önizleme videosu adresi. */
  preview?: string | undefined;
  /** Age rating ("13+", "18", "PG-13"). @tr Yaş sınırı ("13+", "18", "PG-13"). */
  rating?: string | undefined;
  /** Run time in seconds (films). @tr Süre, saniye (filmler). */
  duration?: number | undefined;
  /** Number of seasons (series). @tr Sezon sayısı (diziler). */
  seasons?: number | undefined;
  /** Release year. @tr Yayın yılı. */
  year?: number | undefined;
  /** Genres / mood tags. @tr Türler / ruh hâli etiketleri. */
  tags?: string[] | undefined;
  /** Best quality. @tr En iyi kalite. */
  quality?: "HD" | "4K" | undefined;
  /** How much is watched, 0–1 (continue watching). @tr İzlenen kısım, 0–1 (izlemeye devam et). */
  progress?: number | undefined;
  /** Short synopsis. @tr Kısa özet. */
  synopsis?: string | undefined;
  /** Match for this viewer, 0–100. @tr Bu izleyiciye uygunluk, 0–100. */
  match?: number | undefined;
}

/** The look of a card. @tr Kartın görünümü. */
export type TitleCardVariant = "default" | "continue" | "top10" | "poster";
/** A round button of the panel. @tr Paneldeki yuvarlak düğmelerden biri. */
export type TitleCardAction = "play" | "add" | "like" | "info";
/** A tag of the panel. @tr Paneldeki etiketlerden biri. */
export type TitleCardTag = "rating" | "length" | "quality" | "match" | "genres";

/** Own texts of TitleCard. @tr TitleCard'ın kendi metinleri. */
export interface TitleCardLabels {
  play?: string | undefined;
  add?: string | undefined;
  remove?: string | undefined;
  like?: string | undefined;
  info?: string | undefined;
  locked?: string | undefined;
  watched?: ((percent: number) => string) | undefined;
  duration?: ((seconds: number) => string) | undefined;
  seasons?: ((n: number) => string) | undefined;
  match?: ((n: number) => string) | undefined;
  rank?: ((n: number) => string) | undefined;
}

export interface TitleCardProps {
  /** The title shown. @tr Gösterilen başlık. */
  title: MaybeFn<VideoTitle>;
  /** Look: default (16:9), continue (watched bar), top10 (rank numeral beside the poster) or poster (2:3). @tr Görünüm: default (16:9), continue (izlenme çubuğu), top10 (afişin yanında sıra rakamı) ya da poster (2:3). */
  variant?: MaybeFn<TitleCardVariant | undefined>;
  /** Place in the top 10 (1–10), drawn as the outlined numeral. @tr İlk 10'daki sırası (1–10); dış çizgili rakam olarak çizilir. */
  rank?: MaybeFn<number | undefined>;
  /** Grow on hover / focus and reveal the panel (default true); false: a plain card. @tr Üzerine gelince / odakta büyür ve paneli açar (varsayılan true); false: düz kart. */
  expand?: MaybeFn<boolean | undefined>;
  /** Play the silent preview while open (default true; never with reduced motion or save-data). @tr Açıkken sessiz önizlemeyi oynatır (varsayılan true; azaltılmış harekette ve veri tasarrufunda asla). */
  preview?: MaybeFn<boolean | undefined>;
  /** Wait before a hover opens the card, ms (default 400). @tr Üzerine gelmenin kartı açmasından önceki bekleme, ms (varsayılan 400). */
  delay?: number | undefined;
  /** Round buttons: true (all), false (none) or a list of play, add, like, info. @tr Yuvarlak düğmeler: true (hepsi), false (hiçbiri) ya da play, add, like, info listesi. */
  actions?: MaybeFn<boolean | readonly TitleCardAction[] | undefined>;
  /** Tags: true (all), false (none) or a list of rating, length, quality, match, genres. @tr Etiketler: true (hepsi), false (hiçbiri) ya da rating, length, quality, match, genres listesi. */
  tags?: MaybeFn<boolean | readonly TitleCardTag[] | undefined>;
  /** The title logo or name over the cover (default true). @tr Kapağın üstündeki başlık logosu ya da adı (varsayılan true). */
  caption?: MaybeFn<boolean | undefined>;
  /** The watched bar when the title has progress (default true). @tr Başlıkta ilerleme varken izlenme çubuğu (varsayılan true). */
  progress?: MaybeFn<boolean | undefined>;
  /** In the viewer's list (the add button shows a check). @tr İzleyicinin listesinde (ekle düğmesi onay işareti gösterir). */
  inList?: MaybeFn<boolean | undefined>;
  /** Liked by the viewer. @tr İzleyici beğenmiş. */
  liked?: MaybeFn<boolean | undefined>;
  /** Locked (above the profile's age limit): blurred, a lock badge, no buttons, no preview. @tr Kilitli (profilin yaş sınırının üstünde): bulanık, kilit rozeti, düğme yok, önizleme yok. */
  locked?: MaybeFn<boolean | undefined>;
  /** Play pressed (button or the P key). @tr Oynat'a basıldı (düğme ya da P tuşu). */
  onPlay?: Handler<[title: VideoTitle]> | undefined;
  /** Add to list toggled; `on` is the new state. @tr Listeye ekle değişti; `on` yeni durum. */
  onAdd?: Handler<[on: boolean, title: VideoTitle]> | undefined;
  /** Like toggled; `on` is the new state. @tr Beğeni değişti; `on` yeni durum. */
  onLike?: Handler<[on: boolean, title: VideoTitle]> | undefined;
  /** More info (the chevron, a click on the card or Enter); `el` is the card, for a dialog that grows from it. @tr Daha fazla bilgi (ok, karta tıklama ya da Enter); `el` kartın kendisi, ondan büyüyen bir diyalog için. */
  onInfo?: Handler<[title: VideoTitle, el: HTMLElement]> | undefined;
  /** Called when the card opens or closes. @tr Kart açılınca ya da kapanınca çağrılır. */
  onOpenChange?: Handler<[open: boolean]> | undefined;
  /** Growth: "grow" (scale 1.35, default), "lift" (a small rise) or false (no movement). @tr Büyüme: "grow" (1.35 ölçek, varsayılan), "lift" (küçük yükselme) ya da false (hareketsiz). */
  motion?: MaybeFn<"grow" | "lift" | false | undefined>;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: TitleCardLabels | undefined;
  /** Extra class on the root. @tr Köke eklenen sınıf. */
  class?: ClassProp;
}

const LIFT = "translateY(-6px) scale(1.06)";

/** Run time as "1 h 52 min" / "48 min". */
export const runTime = (seconds: number): string => {
  const hrs = Math.floor(seconds / 3600), min = Math.round((seconds % 3600) / 60);
  return hrs ? (min ? t`${hrs} h ${min} min` : t`${hrs} h`) : t`${min} min`;
};
/** "3 seasons" / "1 season". */
export const seasonsText = (n: number): string => (n === 1 ? t`1 season` : t`${n} seasons`);

/** `<TitleCard title={item} variant="continue" onPlay={watch} onInfo={(item, el) => openDetail(item, el)} />` */
export function TitleCard(props: TitleCardProps): Element {
  const T = (): VideoTitle => val(props.title);
  const L = props.labels ?? {};
  const open = signal(false);
  const origin = signal("center center");
  const variant = (): TitleCardVariant => val(props.variant) ?? "default";
  const locked = (): boolean => !!val(props.locked);
  const canOpen = (): boolean => val(props.expand) !== false;
  const act = (k: TitleCardAction): boolean => !locked() && hasPart(props.actions, k);
  const tag = (k: TitleCardTag): boolean => hasPart(props.tags, k);
  let root!: HTMLElement, box!: HTMLElement, timer: ReturnType<typeof setTimeout> | undefined, anim: Played | null = null;
  let hover = false, focused = false;

  const lengthText = (x: VideoTitle): string | null =>
    x.seasons ? (L.seasons ?? seasonsText)(x.seasons) : x.duration ? (L.duration ?? runTime)(x.duration) : null;
  const matchText = (n: number): string => (L.match ? L.match(n) : t`${Math.round(n)}% match`);
  const name = computed(() => {
    const x = T(), n = val(props.rank), parts = [variant() === "top10" && n != null ? `${L.rank ? L.rank(n) : t`Number ${n}`}, ${x.title}` : x.title];
    if (locked()) parts.push(L.locked ?? t`Locked`);
    if (x.rating) parts.push(x.rating);
    const len = lengthText(x); if (len) parts.push(len);
    if (x.quality) parts.push(x.quality);
    if (x.tags?.length) parts.push(x.tags.join(", "));
    return parts.join(", ");
  });

  // which way to grow: a card near an edge of its row (or the window) grows inward, from the side it touches. Measured
  // from the rects, so a right-to-left row mirrors by itself
  const measureOrigin = (): void => {
    const r = root.getBoundingClientRect();
    const area = (root.closest(".m-trow-viewport") as HTMLElement | null)?.getBoundingClientRect()
      ?? { left: 0, right: globalThis.innerWidth || r.right };
    const grow = (r.width * 0.35) / 2;
    const x = r.left - grow < area.left + 4 ? "left" : r.right + grow > area.right - 4 ? "right" : "center";
    origin.set(`${x} 40%`);
  };
  const grow = (on: boolean): void => {
    const m = val(props.motion);
    const to = on ? (m === "lift" ? LIFT : "scale(1.35)") : "none";
    const from = (globalThis.getComputedStyle?.(box)?.transform || "none");
    anim?.cancel(); anim = null;
    box.style.setProperty("transform", to);
    if (still(m) || from === to) return;
    anim = play(box, [{ transform: from }, { transform: to }], { duration: on ? 360 : 240, easing: on ? "expo" : "out" });
  };
  const setOpen = (v: boolean): void => {
    if (v && !canOpen()) return;
    if (open.peek() === v) return;
    if (v) measureOrigin();
    open.set(v);
    grow(v);
    props.onOpenChange?.(v);
  };
  const sync = (): void => { clearTimeout(timer); setOpen(hover || focused); };

  const onPointerEnter = (e: PointerEvent): void => {
    if (e.pointerType === "touch") return;
    hover = true;
    clearTimeout(timer);
    timer = later(() => { if (hover) setOpen(true); }, props.delay ?? 400);
  };
  const onPointerLeave = (): void => { hover = false; sync(); };
  // keyboard focus opens at once; focus that follows a press (mouse, touch) does not hold the card open
  let pressed = false;
  const onPointerDown = (): void => { pressed = true; };
  const onFocusIn = (): void => {
    const kb = !pressed;
    pressed = false;
    if (kb) { focused = true; sync(); }
  };
  const onFocusOut = (e: FocusEvent): void => {
    if (root.contains(e.relatedTarget as Node | null)) return;
    focused = false; sync();
  };
  const info = (): void => { props.onInfo?.(T(), root); };
  const playNow = (): void => { if (!locked()) props.onPlay?.(T()); };
  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.target !== root) return;
    if (e.key === "Enter") { e.preventDefault(); info(); }
    else if ((e.key === "p" || e.key === "P") && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); playNow(); }
    else if (e.key === "Escape" && open.peek()) { e.preventDefault(); focused = false; hover = false; sync(); }
  };
  const onClick = (e: MouseEvent): void => {
    if ((e.target as Element).closest?.("button, a")) return;
    info();
  };

  const cover = (): string => { const x = T(); return (variant() === "poster" || variant() === "top10") && x.poster ? x.poster : x.image; };
  const tall = (): boolean => (variant() === "poster" || variant() === "top10") && !!T().poster;

  const media = h("div", { class: "m-tcard-media" },
    h(Picture, { src: cover, alt: "", class: "m-tcard-cover", fit: "cover" }),
    // the silent preview: an Overlay video above the cover (muted, looping, inline; the poster stays on reduced
    // motion and save-data), mounted only while the card is open
    () => (open() && !locked() && val(props.preview) !== false && T().preview
      ? h(Overlay, { src: T().preview, type: "video", poster: cover(), front: true, layer: 1, class: "m-tcard-preview" })
      : null),
    () => (val(props.caption) !== false
      ? h("div", { class: "m-tcard-caption", "aria-hidden": "true" },
        T().logo ? h(Picture, { class: "m-tcard-logo", src: T().logo, alt: "", fit: "contain" }) : h("span", { class: "m-tcard-name" }, T().title))
      : null),
    () => (locked() ? h("span", { class: "m-tcard-lock", "aria-hidden": "true" }, glyph(lock, "m-svg m-tcard-lock-icon")) : null),
    () => {
      const p = T().progress;
      if (val(props.progress) === false || p == null || (variant() !== "continue" && p <= 0)) return null;
      const pct = Math.round(clamp(p, 0, 1) * 100);
      return h(Progress, { value: pct, size: "sm", class: "m-tcard-progress", ariaLabel: L.watched ? L.watched(pct) : t`Watched ${pct}%` });
    },
  );

  const actions = (): unknown => {
    if (!act("play") && !act("add") && !act("like") && !act("info")) return null;
    return h("div", { class: "m-tcard-actions" },
      act("play") && h(IconButton, { icon: playIcon, label: L.play ?? t`Play`, shape: "round", variant: "solid", class: "m-tcard-play", onClick: playNow }),
      act("add") && h(IconButton, { icon: () => (val(props.inList) ? check : plus), shape: "round", class: "m-tcard-add",
        label: () => (val(props.inList) ? L.remove ?? t`Remove from my list` : L.add ?? t`Add to my list`), pressed: () => !!val(props.inList),
        onClick: () => props.onAdd?.(!val(props.inList), T()) }),
      act("like") && h(LikeButton, { liked: () => !!val(props.liked), size: "sm", class: "m-tcard-like", label: L.like ?? t`Like`, onToggle: (on: boolean) => props.onLike?.(on, T()) }),
      h("span", { class: "m-tcard-gap" }),
      act("info") && h(IconButton, { icon: chevronDown, label: L.info ?? t`More info`, shape: "round", class: "m-tcard-info", onClick: info }),
    );
  };
  const tags = (): unknown => {
    const x = T(), len = lengthText(x);
    const row = [
      tag("match") && x.match != null ? h("span", { class: "m-tcard-match" }, matchText(x.match)) : null,
      tag("rating") && x.rating ? h(AgeBadge, { rating: x.rating, size: "sm", class: "m-tcard-age" }) : null,
      tag("length") && len ? h("span", { class: "m-tcard-length" }, len) : null,
      tag("quality") && x.quality ? h("span", { class: "m-tcard-quality" }, x.quality) : null,
    ].filter(Boolean);
    const genres = tag("genres") && x.tags?.length
      ? h("div", { class: "m-tcard-genres" }, x.tags.flatMap((g, i) => (i ? [h("span", { class: "m-tcard-dot", "aria-hidden": "true" }, "•"), h("span", null, g)] : [h("span", null, g)])))
      : null;
    return [row.length ? h("div", { class: "m-tcard-tags" }, row) : null, genres];
  };

  box = h("div", { class: "m-tcard-box", style: () => ({ "transform-origin": origin() }) },
    media,
    () => (canOpen() ? h("div", { class: "m-tcard-panel", inert: () => (open() ? null : ""), "aria-hidden": () => (open() ? null : "true") }, actions, tags) : null),
  ) as HTMLElement;

  root = h("div", {
    class: () => cx("m-tcard", `m-tcard-${variant()}`, tall() && "is-tall", open() && "is-open", locked() && "is-locked",
      val(props.motion) === "lift" && "m-tcard-lift", val(props.class)),
    role: "group", tabindex: "0", "aria-label": name, "data-id": () => T().id,
    onPointerEnter, onPointerLeave, onPointerDown, onFocusIn, onFocusOut, onKeyDown, onClick,
  },
  () => {
    const n = val(props.rank);
    return variant() === "top10" && n != null
      ? h("span", { class: "m-tcard-rank", "aria-hidden": "true" }, String(n))
      : null;
  },
  box) as HTMLElement;
  return root;
}
