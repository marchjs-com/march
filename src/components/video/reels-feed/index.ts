// ReelsFeed (march/video): a vertical feed of short videos, one per screen (CSS scroll-snap). Only the reel in view
// plays; the others pause and go back to the start, and the next one preloads its metadata. A tap pauses / plays with
// a big glyph flash, a double tap likes with a heart burst. One unmute is for the whole feed (and remembered). Side
// actions (like with count, comment, share, more, mute), the author row (Avatar, VerifiedMark, FollowButton), a clamped
// caption, the music line and a thin progress line per reel. Reduced motion: nothing autoplays (poster + play button).
//   READ prop items, index, muted, loop, side actions, onFollow, labels, motion, height, class
//   WRITE index, muted          STORE local (sound on for the whole feed)
//   OBSERVE visible (each reel) → play it, pause + reset the rest, preload the next   [whenVisible]
//   ON key ArrowUp|ArrowDown|PageUp|PageDown|j|k → the neighbour; Space → pause / play; m → mute
//   ON tap → pause / play + glyph flash [play()]; double tap → like + heartBurst
//   COMPOSE LikeButton, IconButton, Avatar, VerifiedMark, FollowButton, ClampText, Progress
//   ROLE feed / article   ARIA posinset, setsize, pressed   RESPECT reduced-motion [still(props.motion), reducedMotion()]
//   FORMAT count   TRANSLATE text
import "./reels-feed.css";
import { h } from "../../../dom/h.ts";
import { For } from "../../../dom/for.ts";
import { signal, effect, untrack, batch, type Accessor } from "../../../core/reactive.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { on, later, load, save, type Handler } from "../../../core/util.ts";
import { whenVisible } from "../../../ui/observe.ts";
import { formatCount } from "../../../ui/format.ts";
import { model } from "../../../forms/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { reducedMotion } from "../../../motion/engine/prefs.ts";
import { svgIcon } from "../../../icons/svg.ts";
import { play as playGlyph } from "../../../icons/glyphs/play.ts";
import { pause as pauseGlyph } from "../../../icons/glyphs/pause.ts";
import { heart } from "../../../icons/glyphs/heart.ts";
import { message } from "../../../icons/glyphs/message.ts";
import { send } from "../../../icons/glyphs/send.ts";
import { more as moreGlyph } from "../../../icons/glyphs/more.ts";
import { music } from "../../../icons/glyphs/music.ts";
import { LikeButton, heartBurst } from "../../social/like-button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Avatar } from "../../social/avatar/index.ts";
import { VerifiedMark } from "../../social/verified-mark/index.ts";
import { FollowButton, type FollowState } from "../../social/follow-button/index.ts";
import { ClampText } from "../../typography/clamp-text/index.ts";
import { Progress } from "../../feedback/progress/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One short video of the feed. @tr Akıştaki bir kısa video. */
export interface Reel {
  id: string;
  /** Video URL. @tr Video adresi. */
  src: string;
  /** Picture before it plays. @tr Oynamadan önceki görsel. */
  poster?: string | undefined;
  author: { name: string; avatar?: string | undefined; verified?: boolean | undefined };
  caption?: string | undefined;
  /** The sound's name ("Song · Artist"). @tr Sesin adı ("Şarkı · Sanatçı"). */
  music?: string | undefined;
  likes?: number | undefined;
  comments?: number | undefined;
  liked?: boolean | undefined;
}

/** Own texts. @tr Kendi metinlerin. */
export interface ReelsFeedLabels {
  feed?: string; like?: string; comment?: string; share?: string; more?: string; mute?: string; unmute?: string;
  play?: string; tapForSound?: string;
  /** Name of a reel for screen readers (index 0-based). @tr Ekran okuyucular için bir videonun adı (index 0'dan). */
  reel?: (reel: Reel, index: number, count: number) => string;
}

export interface ReelsFeedProps {
  /** The videos. @tr Videolar. */
  items: MaybeFn<readonly Reel[]>;
  /** The reel in view (0-based; bind:index). @tr Görünen video (0'dan; bind:index). */
  index?: MaybeFn<number | undefined>;
  /** Writes the index back (bind:index). @tr Sırayı geri yazar (bind:index). */
  setIndex?: ((i: number) => void) | undefined;
  /** Called when another reel comes into view. @tr Başka bir video görününce çağrılır. */
  onIndexChange?: Handler<[index: number, reel: Reel]> | undefined;
  /** Loop each video (default true); false moves to the next one at the end. @tr Her videoyu döngüde oynat (varsayılan true); false: bitince sonrakine geçer. */
  loop?: MaybeFn<boolean | undefined>;
  /** Sound off for the whole feed (bind:muted). Default: true, or what the viewer chose last. @tr Bütün akışta ses kapalı (bind:muted). Varsayılan: true ya da izleyicinin son seçimi. */
  muted?: MaybeFn<boolean | undefined>;
  /** Writes muted back (bind:muted). @tr Sessizliği geri yazar (bind:muted). */
  setMuted?: ((m: boolean) => void) | undefined;
  /** localStorage key that remembers the sound choice (default "m.reels.muted"; false: not remembered). @tr Ses seçimini hatırlayan localStorage anahtarı (varsayılan "m.reels.muted"; false: hatırlanmaz). */
  remember?: string | false | undefined;
  /** The side actions column (default true). @tr Yandaki eylemler sütunu (varsayılan true). */
  actions?: boolean | undefined;
  /** The like button with its count (default true). @tr Sayılı beğeni düğmesi (varsayılan true). */
  like?: boolean | undefined;
  /** The comment button (default true). @tr Yorum düğmesi (varsayılan true). */
  comment?: boolean | undefined;
  /** The share button (default true). @tr Paylaş düğmesi (varsayılan true). */
  share?: boolean | undefined;
  /** The more button (default true). @tr Daha fazla düğmesi (varsayılan true). */
  more?: boolean | undefined;
  /** The mute button in the side column (default true). @tr Yan sütundaki ses düğmesi (varsayılan true). */
  muteButton?: boolean | undefined;
  /** The "Tap for sound" pill while muted (default true). @tr Sessizken "Ses için dokun" hapı (varsayılan true). */
  unmuteHint?: boolean | undefined;
  /** The author row (default true). @tr Yazar satırı (varsayılan true). */
  author?: boolean | undefined;
  /** The caption (default true). @tr Açıklama (varsayılan true). */
  caption?: boolean | undefined;
  /** Lines of caption before "more" (default 2). @tr "Devamı"ndan önceki açıklama satırı (varsayılan 2). */
  captionLines?: number | undefined;
  /** The music line (default true). @tr Müzik satırı (varsayılan true). */
  music?: boolean | undefined;
  /** The thin progress line at the bottom (default true). @tr Alttaki ince ilerleme çizgisi (varsayılan true). */
  progress?: boolean | undefined;
  /** Double tap likes (default true). @tr Çift dokunuş beğenir (varsayılan true). */
  doubleTapLike?: boolean | undefined;
  /** Called when a reel is liked or unliked. @tr Bir video beğenilince ya da beğeni kalkınca çağrılır. */
  onLike?: Handler<[reel: Reel, liked: boolean]> | undefined;
  /** Called by the comment button. @tr Yorum düğmesiyle çağrılır. */
  onComment?: Handler<[reel: Reel]> | undefined;
  /** Called by the share button. @tr Paylaş düğmesiyle çağrılır. */
  onShare?: Handler<[reel: Reel]> | undefined;
  /** Called by the more button. @tr Daha fazla düğmesiyle çağrılır. */
  onMore?: Handler<[reel: Reel]> | undefined;
  /** Shows a FollowButton in the author row; called with the new state. @tr Yazar satırında FollowButton gösterir; yeni durumla çağrılır. */
  onFollow?: Handler<[reel: Reel, state: FollowState]> | undefined;
  /** Height of the feed (default "100%": the container decides). @tr Akışın yüksekliği (varsayılan "100%": kapsayıcı belirler). */
  height?: MaybeFn<string | undefined>;
  /** "pop" (default: glyph flash, heart burst, smooth scroll) or false (no movement). @tr "pop" (varsayılan: simge parlaması, kalp patlaması, yumuşak kaydırma) ya da false (hareketsiz). */
  motion?: MaybeFn<"pop" | false | undefined>;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: ReelsFeedLabels | undefined;
  /** Extra class on the root. @tr Köke eklenen sınıf. */
  class?: ClassProp;
}

/** What mountReel() gives back: the small part of a player a reel needs. */
interface ReelPlayback { time: Accessor<number>; duration: Accessor<number>; play(): void; pause(reset: boolean): void }

/**
 * Drive one <video> of the feed (kept small and on its own so it can move to march/av's player later): time and
 * length as signals, play (a refused unmuted autoplay retries muted and reports it), pause (and back to the start).
 */
function mountReel(video: HTMLVideoElement, o: { onBlocked: () => void; onEnded: () => void }): ReelPlayback {
  const time = signal(0), duration = signal(0);
  const len = (): void => { const d = video.duration; duration.set(Number.isFinite(d) && d > 0 ? d : 0); };
  on(video, "timeupdate", () => time.set(video.currentTime || 0));
  on(video, "loadedmetadata", len);
  on(video, "durationchange", len);
  on(video, "ended", () => o.onEnded());
  return {
    time, duration,
    play() {
      const p = typeof video.play === "function" ? video.play() : undefined;
      p?.catch?.(() => { if (video.muted) return; video.muted = true; o.onBlocked(); void video.play().catch(() => {}); });
    },
    pause(reset) {
      if (typeof video.pause === "function" && video.paused !== true) video.pause();
      if (reset && video.currentTime) { video.currentTime = 0; time.set(0); }
    },
  };
}

const soundIcon = (muted: () => boolean): Element => h("svg", { viewBox: "0 0 24 24", class: "m-svg m-reel-sound", "aria-hidden": "true", fill: "none", stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round" },
  h("path", { d: "M4 9.5h3.5L12 5.5v13l-4.5-4H4z", fill: "currentColor" }),
  () => (muted() ? h("path", { d: "M16 9.5l5 5M21 9.5l-5 5" }) : h("path", { d: "M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" }))) as Element;

/** `<ReelsFeed items={reels} bind:index={$i} onLike={like} onComment={openComments} onFollow={follow} />` */
export function ReelsFeed(props: ReelsFeedProps): Element {
  const items = (): readonly Reel[] => val(props.items) ?? [];
  const key = props.remember === false ? "" : props.remember ?? "m.reels.muted";
  const [index, writeIndex] = model<number>(props, 0, "index");
  const [muted, writeMuted] = model<boolean>(props, key ? load(key, true) : true, "muted");
  const setMuted = (m: boolean): void => { writeMuted(m); if (key) save(key, m); };
  // paused by the viewer (a tap); every new reel starts playing again, except under reduced motion (nothing autoplays)
  const paused = signal(reducedMotion());
  const L = (): ReelsFeedLabels => props.labels ?? {};
  let scroller!: HTMLElement, shown = untrack(index);
  const reels: (HTMLElement | undefined)[] = [];

  const select = (i: number, from: "view" | "key"): void => {
    const list = items();
    if (i < 0 || i >= list.length || i === untrack(index)) return;
    shown = i;
    batch(() => { paused.set(reducedMotion()); writeIndex(i); });
    props.onIndexChange?.(i, list[i]!);
    if (from === "key") scrollTo(i);
  };
  const scrollTo = (i: number): void => {
    const el = reels[i];
    if (!el || !scroller) return;
    if (typeof scroller.scrollTo === "function") scroller.scrollTo({ top: el.offsetTop, behavior: still(props.motion) ? "auto" : "smooth" });
    else scroller.scrollTop = el.offsetTop;
    if (scroller.contains(document.activeElement)) el.focus({ preventScroll: true });
  };
  // an index from outside (bind:index): scroll there
  effect(() => { const i = index(); untrack(() => { if (i !== shown) { shown = i; paused.set(reducedMotion()); scrollTo(i); } }); });

  const key_ = (e: KeyboardEvent): void => {
    const tgt = e.target as Element;
    if (tgt.closest("input, textarea, [contenteditable]")) return;
    const k = e.key, i = untrack(index);
    if (k === "ArrowDown" || k === "PageDown" || k === "j" || k === "J") { e.preventDefault(); select(i + 1, "key"); }
    else if (k === "ArrowUp" || k === "PageUp" || k === "k" || k === "K") { e.preventDefault(); select(i - 1, "key"); }
    else if (k === " " && !tgt.closest("button")) { e.preventDefault(); toggle(); }
    else if (k === "m" || k === "M") setMuted(!untrack(muted));
  };

  const flashEl: (HTMLElement | undefined)[] = [];
  const toggle = (): void => {
    const p = !untrack(paused);
    paused.set(p);
    const el = flashEl[untrack(index)];
    if (!el || still(props.motion)) return;
    el.replaceChildren(svgIcon(p ? pauseGlyph : playGlyph, "m-svg"));
    play(el, [{ opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "scale(1)", offset: 0.3 }, { opacity: 0, transform: "scale(1.3)" }], { duration: 650, easing: "out" });
  };

  const reel = (item: Accessor<Reel>, i: Accessor<number>): Element => {
    const it = untrack(item);
    const liked = signal(!!it.liked), likes = signal(it.likes ?? 0), follow = signal<FollowState>("follow");
    const active = (): boolean => index() === i();
    const setLiked = (v: boolean): void => {
      if (untrack(liked) === v) return;
      batch(() => { liked.set(v); likes.set(Math.max(0, untrack(likes) + (v ? 1 : -1))); });
      props.onLike?.(untrack(item), v);
    };
    let stage!: HTMLElement, flash!: HTMLElement;
    const video = h("video", {
      class: "m-reel-video", src: it.src, poster: it.poster ?? null, muted, playsinline: true, loop: () => val(props.loop) !== false,
      preload: () => (active() ? "auto" : i() === index() + 1 ? "metadata" : "none"), "aria-hidden": "true", tabindex: "-1",
    }) as HTMLVideoElement;
    const pb = mountReel(video, { onBlocked: () => setMuted(true), onEnded: () => { if (val(props.loop) === false && untrack(active)) select(untrack(i) + 1, "key"); } });
    // only the reel in view plays; the rest pause and go back to the start
    effect(() => { const a = active(), p = a && paused(); untrack(() => (a && !p ? pb.play() : pb.pause(!a))); });

    // tap: pause / play; a second tap soon after: like with a burst where the finger is
    let last = 0, pending: ReturnType<typeof setTimeout> | undefined;
    const tap = (e: MouseEvent): void => {
      const now = Date.now(), dbl = props.doubleTapLike !== false && now - last < 300;
      last = dbl ? 0 : now;
      if (dbl) {
        clearTimeout(pending);
        setLiked(true);
        if (still(props.motion)) return;
        const r = stage.getBoundingClientRect();
        const pop = h("span", { class: "m-reel-heart", "aria-hidden": "true", style: { left: `${e.clientX - r.left}px`, top: `${e.clientY - r.top}px` } }, svgIcon(heart, "m-svg")) as HTMLElement;
        stage.append(pop);
        heartBurst(pop, { radius: 48, count: 12 });
        void play(pop, [{ opacity: 0, transform: "translate(-50%, -50%) scale(.4) rotate(-12deg)" }, { opacity: 1, transform: "translate(-50%, -50%) scale(1.15) rotate(6deg)", offset: 0.35 },
          { opacity: 1, transform: "translate(-50%, -50%) scale(1)", offset: 0.6 }, { opacity: 0, transform: "translate(-50%, -90%) scale(.9)" }], { duration: 900, easing: "out" }).finished.then(() => pop.remove());
        return;
      }
      if (props.doubleTapLike === false) { toggle(); return; }
      pending = later(() => { if (untrack(active)) toggle(); else select(untrack(i), "key"); }, 260);
    };

    const name = (): string => L().reel?.(item(), i(), items().length) ?? t`Video ${i() + 1} of ${items().length}, by ${item().author.name}`;
    const side = (cls: string, icon: unknown, label: () => string, fn: () => void, count?: () => number | undefined): Element =>
      h("div", { class: cx("m-reel-action", cls) },
        h(IconButton, { class: "m-reel-btn", inverse: true, shape: "round", title: false, icon, label, onClick: fn }),
        count ? () => { const n = count(); return n ? h("span", { class: "m-reel-count", "aria-hidden": "true" }, formatCount(n)) : null; } : null) as Element;

    const node = h("article", {
      class: () => cx("m-reel", active() && "is-active", active() && paused() && "is-paused"), 
      tabindex: () => (active() ? "0" : "-1"), "aria-posinset": () => String(i() + 1), "aria-setsize": () => String(items().length), "aria-label": name,
    },
      h("div", { class: "m-reel-stage", ref: (x: HTMLElement) => { stage = x; }, onClick: tap }, video,
        h("span", { class: "m-reel-flash", "aria-hidden": "true", ref: (x: HTMLElement) => { flash = x; } })),
      h("div", { class: "m-reel-shade", "aria-hidden": "true" }),
      () => (active() && paused() ? h(IconButton, { class: "m-reel-play", inverse: true, variant: "raised", shape: "round", size: "lg", title: false, icon: playGlyph, label: () => L().play ?? t`Play`, onClick: toggle }) : null),
      props.actions === false ? null : h("div", { class: "m-reel-side" },
        props.like === false ? null : h(LikeButton, { class: "m-reel-like", size: "lg", liked, count: likes, burst: () => !still(props.motion), label: () => L().like ?? t`Like`, onToggle: setLiked }),
        props.comment === false ? null : side("m-reel-comment", message, () => L().comment ?? t`Comments`, () => props.onComment?.(untrack(item)), () => item().comments),
        props.share === false ? null : side("m-reel-share", send, () => L().share ?? t`Share`, () => props.onShare?.(untrack(item))),
        props.more === false ? null : side("m-reel-more", moreGlyph, () => L().more ?? t`More`, () => props.onMore?.(untrack(item))),
        props.muteButton === false ? null : h("div", { class: "m-reel-action m-reel-mute" },
          h(IconButton, { class: "m-reel-btn", inverse: true, shape: "round", title: false, pressed: muted, icon: soundIcon(muted),
            label: () => (muted() ? L().unmute ?? t`Unmute` : L().mute ?? t`Mute`), onClick: () => setMuted(!untrack(muted)) }))),
      h("div", { class: "m-reel-info" },
        props.author === false ? null : h("div", { class: "m-reel-author" },
          h(Avatar, { class: "m-reel-avatar", name: () => item().author.name, src: () => item().author.avatar, size: "sm", decorative: true }),
          h("b", { class: "m-reel-name" }, () => item().author.name),
          () => (item().author.verified ? h(VerifiedMark, { size: "sm", class: "m-reel-verified" }) : null),
          props.onFollow ? h(FollowButton, { class: "m-reel-follow", size: "sm", state: follow, name: () => item().author.name, burst: () => !still(props.motion),
            onChange: (s: FollowState) => { follow.set(s); props.onFollow?.(untrack(item), s); } }) : null),
        props.caption === false ? null : () => (item().caption ? h(ClampText, { class: "m-reel-caption", lines: props.captionLines ?? 2, text: () => item().caption }) : null),
        props.music === false ? null : () => (item().music ? h("p", { class: "m-reel-music" }, svgIcon(music, "m-svg"), h("span", { class: "m-reel-music-text" }, () => item().music)) : null)),
      props.progress === false ? null : h(Progress, { class: "m-reel-progress", variant: "line", inverse: true, size: 2, decorative: true,
        value: () => { const d = pb.duration(); return d ? Math.min(100, (pb.time() / d) * 100) : 0; } })) as HTMLElement;

    // the row may move when items change: keep the index → element tables current
    effect(() => { const k = i(); reels[k] = node; flashEl[k] = flash; });
    // in view (most of it): this one becomes the current reel
    whenVisible(node, (v) => { if (v) select(untrack(i), "view"); }, { threshold: 0.6 });
    return node;
  };

  return h("div", { class: () => cx("m-reels", val(props.class)), style: () => ({ height: val(props.height) ?? "100%" }) },
    h("div", { class: "m-reels-scroll", role: "feed", "aria-label": () => L().feed ?? t`Videos`, "aria-busy": "false", onKeyDown: key_, ref: (x: HTMLElement) => { scroller = x; } },
      h(For, { each: items, key: "id", children: reel })),
    // one tap for the whole feed (remembered)
    props.unmuteHint === false ? null : () => (muted() ? h(Button, { class: "m-reel-hint", size: "sm", shape: "pill", variant: "secondary", icon: soundIcon(() => true),
      onClick: () => setMuted(false), children: L().tapForSound ?? t`Tap for sound` }) : null)) as Element;
}
