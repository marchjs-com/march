// TitleDetail (march/video): the detail dialog of a streaming title that grows out of the card that opened it (a
// container transform on the motion engine: `morph` from the card, `morphBack` into it on close) or, without `from`,
// enters like any Dialog. A cinematic header (cover or a muted trailer under a soft gradient, the logo or the name,
// Play / My List / Like), the facts line (match %, year, AgeBadge, length, quality), the synopsis with a side column
// (cast, genres, "this title is…"), then the sections: episodes (EpisodeList), more like this (TitleCards), cast
// (Avatars) and about. It is a Dialog: focus trap, Escape, scroll inside.
//
// READ prop open, title, from, seasons, similar, sections, actions, labels, motion, class
// STATE shown (stays true while it morphs back)
// COMPOSE Dialog, Picture, Overlay, Button, IconButton, LikeButton, AgeBadge, EpisodeList, TitleCard, Avatar, Chip
// WIRE onClose (Dialog), onPick (EpisodeList), onInfo / onPlay (TitleCard)
// EMIT close, play, add, like, pickSimilar
// ANIMATE grow out of the card / back into it   [morph / morphBack, loaded lazily]
// RESPECT reduced-motion                         [still(props.motion)]
// FORMAT duration [runTime / seasonsText of TitleCard] ; TRANSLATE text
import "./title-detail.css";
import { h } from "../../../dom/h.ts";
import { signal, effect, untrack } from "../../../core/reactive.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { hasPart } from "../../../ui/parts.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { Dialog } from "../../overlays/dialog/index.ts";
import { Picture } from "../../media/picture/index.ts";
import { Overlay } from "../../media/overlay/index.ts";
import { Button } from "../../actions/button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Chip } from "../../actions/chip/index.ts";
import { LikeButton } from "../../social/like-button/index.ts";
import { Avatar } from "../../social/avatar/index.ts";
import { AgeBadge } from "../age-badge/index.ts";
import { EpisodeList, type Season, type Episode } from "../episode-list/index.ts";
import { TitleCard, runTime, seasonsText, type VideoTitle } from "../title-card/index.ts";
import { play as playIcon } from "../../../icons/glyphs/play.ts";
import { plus as plusIcon } from "../../../icons/glyphs/plus.ts";
import { check as checkIcon } from "../../../icons/glyphs/check.ts";
import { x as xIcon } from "../../../icons/glyphs/x.ts";
import type { Handler } from "../../../core/util.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A cast member. @tr Bir oyuncu. */
export interface CastMember {
  /** Name. @tr Ad. */
  name: string;
  /** Character or job. @tr Karakter ya da görev. */
  role?: string | undefined;
  /** Photo URL. @tr Fotoğraf adresi. */
  image?: string | undefined;
}
/** A title with the detail page's extras. @tr Ayrıntı sayfasının ekleriyle bir yapım. */
export interface TitleDetailItem extends VideoTitle {
  /** The cast. @tr Oyuncular. */
  cast?: readonly CastMember[] | undefined;
  /** Creators / directors. @tr Yaratıcılar / yönetmenler. */
  creators?: readonly string[] | undefined;
  /** Trailer video URL (plays muted in the header). @tr Fragman video adresi (başlıkta sessiz oynar). */
  trailer?: string | undefined;
  /** "This title is…" words (moods). @tr "Bu yapım…" sözcükleri (havalar). */
  moods?: readonly string[] | undefined;
}

export type TitleDetailSection = "episodes" | "similar" | "cast" | "about";
export type TitleDetailAction = "play" | "add" | "like";

export interface TitleDetailLabels {
  play?: string; resume?: string; add?: string; remove?: string; like?: string; close?: string;
  episodes?: string; similar?: string; cast?: string; about?: ((title: string) => string) | undefined;
  creators?: string; genres?: string; moods?: string; rating?: string; more?: string;
  match?: ((n: number) => string) | undefined;
}

export interface TitleDetailProps {
  /** Shown while true. @tr Doğruyken görünür. */
  open: MaybeFn<boolean | null | undefined>;
  /** Asks to close (Escape, the scrim, ×); set `open` false — it morphs back first. @tr Kapanmak ister (Escape, örtü, ×); `open`'ı false yap — önce geri küçülür. */
  onClose?: Handler<[]> | undefined;
  /** The title: VideoTitle plus cast, creators, trailer, moods. @tr Yapım: VideoTitle artı cast, creators, trailer, moods. */
  title: MaybeFn<TitleDetailItem>;
  /** The card it grows out of (and back into on close); without it a normal Dialog entrance. @tr İçinden büyüdüğü kart (kapanınca içine döner); yoksa normal Dialog girişi. */
  from?: MaybeFn<Element | null | undefined>;
  /** Seasons for the episodes section (EpisodeList). @tr Bölümler kısmı için sezonlar (EpisodeList). */
  seasons?: MaybeFn<readonly Season[] | undefined>;
  /** The playing / next episode id. @tr Oynayan / sıradaki bölüm kimliği. */
  current?: MaybeFn<string | number | null | undefined>;
  /** Watched share of an episode, 0–1. @tr Bir bölümün izlenen oranı, 0–1. */
  progress?: ((episode: Episode) => number | null | undefined) | undefined;
  /** Titles for "More like this". @tr "Benzerleri" için yapımlar. */
  similar?: MaybeFn<readonly VideoTitle[] | undefined>;
  /** Card look of the similar grid: "poster" (default) or "default". @tr Benzerler ızgarasının kart görünümü: "poster" (varsayılan) ya da "default". */
  similarVariant?: MaybeFn<"poster" | "default" | undefined>;
  /** Sections shown: true (all), false (none) or a list of episodes, similar, cast, about. @tr Gösterilen bölümler: true (hepsi), false (hiçbiri) ya da episodes, similar, cast, about listesi. */
  sections?: MaybeFn<boolean | readonly TitleDetailSection[] | undefined>;
  /** Header buttons: true (all), false or a list of play, add, like. @tr Başlık düğmeleri: true (hepsi), false ya da play, add, like listesi. */
  actions?: MaybeFn<boolean | readonly TitleDetailAction[] | undefined>;
  /** The muted trailer in the header (when the title has one). Default true. @tr Başlıktaki sessiz fragman (yapımda varsa). Varsayılan true. */
  trailer?: MaybeFn<boolean | undefined>;
  /** The side column (cast, genres, moods) next to the synopsis. Default true. @tr Özetin yanındaki yan sütun (oyuncular, türler, havalar). Varsayılan true. */
  side?: MaybeFn<boolean | undefined>;
  /** In My List (the Add button shows a check). @tr Listemde (Ekle düğmesi onay gösterir). */
  inList?: MaybeFn<boolean | undefined>;
  /** Liked. @tr Beğenildi. */
  liked?: MaybeFn<boolean | undefined>;
  /** Play pressed (with the episode when one was picked). @tr Oynat'a basıldı (bir bölüm seçildiyse onunla). */
  onPlay?: Handler<[title: TitleDetailItem, episode?: Episode]> | undefined;
  /** My List toggled. @tr Listem değiştirildi. */
  onAdd?: Handler<[on: boolean, title: TitleDetailItem]> | undefined;
  /** Like toggled. @tr Beğeni değiştirildi. */
  onLike?: Handler<[on: boolean, title: TitleDetailItem]> | undefined;
  /** A similar title pressed (with its card, to open its own detail from it). @tr Benzer bir yapıma basıldı (kartıyla; kendi ayrıntısını ondan açmak için). */
  onPickSimilar?: Handler<[title: VideoTitle, el: HTMLElement]> | undefined;
  /** Motion: "morph" (default: grows out of `from`), "fade", "scale" or false. @tr Hareket: "morph" (varsayılan: `from`'dan büyür), "fade", "scale" ya da false. */
  motion?: MaybeFn<"morph" | "fade" | "scale" | false | undefined>;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: TitleDetailLabels | undefined;
  /** Extra class on the dialog panel. @tr Pencere paneline eklenen sınıf. */
  class?: string | undefined;
}

type MorphMod = typeof import("../../../motion/morph.ts");

/** `<TitleDetail open={$open} onClose={() => $open = false} title={$item} from={$card} seasons={seasons} similar={more} onPlay={watch} />` */
export function TitleDetail(props: TitleDetailProps): unknown {
  const L = (): TitleDetailLabels => props.labels ?? {};
  const T = (): TitleDetailItem => val(props.title);
  const section = (k: TitleDetailSection): boolean => hasPart(props.sections, k);
  const act = (k: TitleDetailAction): boolean => hasPart(props.actions, k);
  const morphs = (): boolean => !still(props.motion) && (val(props.motion) ?? "morph") === "morph" && !!val(props.from);
  const shown = signal(false);
  let panel: HTMLElement | null = null, pending = false;

  // the morph module is loaded once a `from` is in play, so it is there by the time the card is pressed
  let mod: MorphMod | null = null, loading: Promise<MorphMod> | null = null;
  const load = (): Promise<MorphMod> => (loading ??= import("../../../motion/morph.ts").then((m) => (mod = m)));
  if (untrack(() => val(props.from))) void load();

  const enter = (): void => {
    if (!pending) return;
    pending = false;
    const src = val(props.from);
    if (!panel || !src || !morphs()) return;
    const go = (m: MorphMod): void => {
      if (!panel?.isConnected) return;
      panel.style.removeProperty("opacity");
      m.morph(src, panel, { duration: 560 });
      const scrim = panel.parentElement;
      if (scrim) play(scrim, [{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: "out" });
    };
    if (mod) go(mod);
    else { panel.style.setProperty("opacity", "0"); void load().then(go); }
  };
  const leave = (): void => {
    const src = val(props.from);
    if (!panel?.isConnected || !src || !morphs() || !(src as HTMLElement).isConnected) { shown.set(false); return; }
    const done = (): void => { shown.set(false); };
    void load().then((m) => {
      if (!panel?.isConnected) { done(); return; }
      const scrim = panel.parentElement;
      if (scrim) play(scrim, [{ opacity: 1 }, { opacity: 0 }], { duration: 380, easing: "in" });
      void m.morphBack(panel, src).finished.then(done, done);
    });
  };
  effect(() => {
    const o = !!val(props.open);
    untrack(() => { if (o) { if (!shown.peek()) pending = true; shown.set(true); } else if (shown.peek()) leave(); });
  });

  const facts = (x: TitleDetailItem): unknown[] => [
    x.match != null ? h("span", { class: "m-tdetail-match" }, L().match ? L().match!(x.match) : t`${Math.round(x.match)}% match`) : null,
    x.year != null ? h("span", { class: "m-tdetail-year" }, String(x.year)) : null,
    x.rating ? h(AgeBadge, { rating: x.rating, size: "sm", class: "m-tdetail-age" }) : null,
    x.seasons ? h("span", { class: "m-tdetail-len" }, seasonsText(x.seasons)) : x.duration ? h("span", { class: "m-tdetail-len" }, runTime(x.duration)) : null,
    x.quality ? h("span", { class: "m-tdetail-quality" }, x.quality) : null,
  ];
  const line = (label: string, words: readonly string[] | undefined, cls: string): unknown =>
    words?.length ? h("p", { class: cx("m-tdetail-line", cls) }, h("span", { class: "m-tdetail-key" }, `${label}: `), words.join(", ")) : null;

  const hero = (x: TitleDetailItem): Element => h("header", { class: "m-tdetail-hero" },
    h(Picture, { src: x.image, alt: "", class: "m-tdetail-cover", fit: "cover", loading: "eager" }),
    x.trailer && val(props.trailer) !== false && !still(props.motion)
      ? h(Overlay, { src: x.trailer, type: "video", poster: x.image, layer: 1, class: "m-tdetail-trailer" }) : null,
    h(Overlay, { effect: "vignette", layer: 2, class: "m-tdetail-shade" }),
    h(IconButton, { class: "m-tdetail-close", icon: xIcon, shape: "round", title: false, label: L().close ?? t`Close`, onClick: () => props.onClose?.() }),
    h("div", { class: "m-tdetail-head" },
      x.logo ? h(Picture, { src: x.logo, alt: x.title, class: "m-tdetail-logo", fit: "contain" }) : h("h2", { class: "m-tdetail-name" }, x.title),
      h("div", { class: "m-tdetail-actions" },
        act("play") ? h(Button, { class: "m-tdetail-play", variant: "primary", size: "lg", icon: playIcon, "data-autofocus": "",
          onClick: () => props.onPlay?.(x), children: x.progress ? L().resume ?? t`Resume` : L().play ?? t`Play` }) : null,
        act("add") ? h(IconButton, { class: "m-tdetail-add", shape: "round", pressed: () => !!val(props.inList),
          icon: () => (val(props.inList) ? checkIcon : plusIcon),
          label: () => (val(props.inList) ? L().remove ?? t`Remove from My List` : L().add ?? t`Add to My List`),
          onClick: () => props.onAdd?.(!val(props.inList), x) }) : null,
        act("like") ? h(LikeButton, { class: "m-tdetail-like", liked: () => !!val(props.liked), label: L().like ?? t`Like`,
          burst: !still(props.motion), onToggle: (on: boolean) => props.onLike?.(on, x) }) : null)));

  const body = (x: TitleDetailItem): unknown[] => {
    const seasons = val(props.seasons) ?? [], similar = val(props.similar) ?? [], cast = x.cast ?? [];
    const sideOn = val(props.side) !== false;
    return [
      hero(x),
      h("div", { class: cx("m-tdetail-info", !sideOn && "m-tdetail-info-wide") },
        h("div", { class: "m-tdetail-main" },
          h("div", { class: "m-tdetail-facts" }, facts(x)),
          x.synopsis ? h("p", { class: "m-tdetail-synopsis" }, x.synopsis) : null),
        sideOn ? h("aside", { class: "m-tdetail-side" },
          line(L().cast ?? t`Starring`, cast.slice(0, 3).map((c) => c.name).concat(cast.length > 3 ? [L().more ?? t`more`] : []), "m-tdetail-side-cast"),
          line(L().genres ?? t`Genres`, x.tags, "m-tdetail-side-genres"),
          line(L().moods ?? t`This title is`, x.moods, "m-tdetail-side-moods")) : null),
      section("episodes") && seasons.length ? h("section", { class: "m-tdetail-section m-tdetail-episodes" },
        h("h3", { class: "m-tdetail-h" }, L().episodes ?? t`Episodes`),
        h(EpisodeList, { seasons, current: () => val(props.current), progress: props.progress, motion: still(props.motion) ? false : undefined,
          onPick: (ep: Episode) => props.onPlay?.(x, ep) })) : null,
      section("similar") && similar.length ? h("section", { class: "m-tdetail-section m-tdetail-similar" },
        h("h3", { class: "m-tdetail-h" }, L().similar ?? t`More like this`),
        h("ul", { class: cx("m-tdetail-grid", `m-tdetail-grid-${val(props.similarVariant) ?? "poster"}`) },
          similar.map((s) => h("li", { class: "m-tdetail-grid-item" }, h(TitleCard, {
            title: s, variant: val(props.similarVariant) ?? "poster", expand: false, motion: still(props.motion) ? false : undefined,
            onPlay: (v: VideoTitle) => props.onPlay?.(v), onInfo: (v: VideoTitle, el: HTMLElement) => props.onPickSimilar?.(v, el),
          }))))) : null,
      section("cast") && cast.length ? h("section", { class: "m-tdetail-section m-tdetail-cast" },
        h("h3", { class: "m-tdetail-h" }, L().cast ?? t`Starring`),
        h("ul", { class: "m-tdetail-people" }, cast.map((c) => h("li", { class: "m-tdetail-person" },
          h(Avatar, { name: c.name, src: c.image, size: "lg", decorative: true }),
          h("span", { class: "m-tdetail-person-name" }, c.name),
          c.role ? h("span", { class: "m-tdetail-person-role" }, c.role) : null)))) : null,
      section("about") ? h("section", { class: "m-tdetail-section m-tdetail-about" },
        h("h3", { class: "m-tdetail-h" }, L().about ? L().about!(x.title) : t`About ${x.title}`),
        line(L().creators ?? t`Creators`, x.creators, "m-tdetail-about-creators"),
        line(L().cast ?? t`Starring`, cast.map((c) => c.name), "m-tdetail-about-cast"),
        x.tags?.length ? h("div", { class: "m-tdetail-line m-tdetail-about-genres" }, h("span", { class: "m-tdetail-key" }, `${L().genres ?? t`Genres`}: `),
          x.tags.map((g) => h(Chip, { size: "sm", class: "m-tdetail-chip", children: g }))) : null,
        line(L().moods ?? t`This title is`, x.moods, "m-tdetail-about-moods"),
        x.rating ? h("div", { class: "m-tdetail-line m-tdetail-about-rating" }, h("span", { class: "m-tdetail-key" }, `${L().rating ?? t`Maturity rating`}: `),
          h(AgeBadge, { rating: x.rating, size: "sm" })) : null) : null,
    ];
  };

  const m = (): "fade" | "scale" | "none" => {
    if (morphs() || still(props.motion)) return "none";
    return val(props.motion) === "fade" ? "fade" : "scale";
  };
  return h(Dialog, {
    open: shown, size: "lg", onClose: () => props.onClose?.(),
    get class() { return cx("m-tdetail", props.class); },
    get label() { return T().title; },
    get motion() { return m(); },
    children: () => {
      const x = T();
      return untrack(() => h("div", {
        class: "m-tdetail-body",
        ref: (el: HTMLElement) => { queueMicrotask(() => { panel = el.closest<HTMLElement>(".m-dialog"); enter(); }); },
      }, body(x)));
    },
  });
}
