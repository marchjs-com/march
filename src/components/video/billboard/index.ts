// Billboard (march/video): the hero at the top of a browse screen. The cover fills it (a slow Ken Burns zoom while
// idle), soft gradients at the bottom and the start keep the text readable: the title logo (or the name in a display
// font), a three-line synopsis, Play and More info. Once it is on screen the muted trailer starts after a moment; the
// synopsis fades out while it plays, and when it ends (or fails) the cover cross-fades back, the synopsis returns and a
// replay button takes the mute button's place. The age rating sits on a soft bar at the end side. The trailer pauses
// off-screen and never runs with reduced motion or save-data. Every part, text and motion is optional.
//
// The trailer is an Overlay video (the one muted inline video layer of March, loaded as its own chunk). VideoBackground
// was not composed: it loops, brings its own tint and pause button, and has no end / mute / replay.
//
// Semantic pseudocode (docs/internal/semantic-map.md › 1; shared forms in brackets):
//   READ prop title (+ trailer), autoplay, delay, parts (logo, synopsis, rating, mute, info, play), height, labels, motion
//   STATE trailer: idle → loading → playing → ended | failed ; muted
//   OBSERVE visible → start after the delay, pause off-screen         [whenVisible(), later()]
//   COMPOSE Picture, Overlay (trailer video, shade), Button, IconButton, AgeBadge, ClampText
//   ON click mute → toggle (aria-pressed) ; replay → from the start ; Play → EMIT play ; More info → EMIT info
//   ANIMATE Ken Burns on the cover, text rises in                     [play()]
//   RESPECT reduced-motion / save-data / motion off                    [quietMedia(), still(props.motion)]
//   TRANSLATE labels  MIRROR rtl (logical CSS)
import "./billboard.css";
import { h } from "../../../dom/h.ts";
import { signal, computed, onCleanup } from "../../../core/reactive.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, later, listen, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { whenVisible } from "../../../ui/observe.ts";
import { play, type Played } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { defineIcon } from "../../../icons/svg.ts";
import { Picture } from "../../media/picture/index.ts";
import { Overlay, quietMedia } from "../../media/overlay/index.ts";
import { Button } from "../../actions/button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { ClampText } from "../../typography/clamp-text/index.ts";
import { AgeBadge } from "../age-badge/index.ts";
import { play as playIcon } from "../../../icons/glyphs/play.ts";
import { info as infoIcon } from "../../../icons/glyphs/info.ts";
import { rotateCcw } from "../../../icons/glyphs/rotateCcw.ts";
import type { Handler } from "../../../core/util.ts";
import type { VideoTitle } from "../title-card/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A title with its trailer. @tr Fragmanıyla birlikte bir başlık. */
export interface BillboardTitle extends VideoTitle {
  /** Trailer video URL (played muted, once). @tr Fragman videosu adresi (sessiz, bir kez oynar). */
  trailer?: string | undefined;
}

/** Own texts of Billboard. @tr Billboard'un kendi metinleri. */
export interface BillboardLabels {
  play?: string | undefined;
  info?: string | undefined;
  mute?: string | undefined;
  replay?: string | undefined;
}

export interface BillboardProps {
  /** The featured title (cover, logo, synopsis, rating, trailer). @tr Öne çıkan başlık (kapak, logo, özet, yaş sınırı, fragman). */
  title: MaybeFn<BillboardTitle>;
  /** Start the muted trailer once visible (default true; never with reduced motion or save-data). @tr Görününce sessiz fragmanı başlatır (varsayılan true; azaltılmış harekette ve veri tasarrufunda asla). */
  autoplay?: MaybeFn<boolean | undefined>;
  /** Wait before the trailer starts, ms (default 1200). @tr Fragman başlamadan önceki bekleme, ms (varsayılan 1200). */
  delay?: number | undefined;
  /** The title logo image when the title has one (default true; false: the name in the display font). @tr Başlığın logosu varsa logo görseli (varsayılan true; false: görüntü yazı tipinde ad). */
  logo?: MaybeFn<boolean | undefined>;
  /** The synopsis (default true). @tr Özet (varsayılan true). */
  synopsis?: MaybeFn<boolean | undefined>;
  /** Lines of the synopsis (default 3). @tr Özetin satır sayısı (varsayılan 3). */
  lines?: number | undefined;
  /** The age rating on its bar at the end side (default true). @tr Bitiş tarafındaki şeritte yaş sınırı (varsayılan true). */
  rating?: MaybeFn<boolean | undefined>;
  /** The mute / replay button (default true). @tr Ses kapat / yeniden oynat düğmesi (varsayılan true). */
  mute?: MaybeFn<boolean | undefined>;
  /** The Play button (default true). @tr Oynat düğmesi (varsayılan true). */
  play?: MaybeFn<boolean | undefined>;
  /** The More info button (default true). @tr Daha fazla bilgi düğmesi (varsayılan true). */
  info?: MaybeFn<boolean | undefined>;
  /** Start with the trailer's sound off (default true). @tr Fragmanı sesi kapalı başlatır (varsayılan true). */
  muted?: boolean | undefined;
  /** Play pressed. @tr Oynat'a basıldı. */
  onPlay?: Handler<[title: BillboardTitle]> | undefined;
  /** More info pressed; `el` is the billboard. @tr Daha fazla bilgiye basıldı; `el` billboard'un kendisi. */
  onInfo?: Handler<[title: BillboardTitle, el: HTMLElement]> | undefined;
  /** The trailer started or ended. @tr Fragman başladı ya da bitti. */
  onTrailer?: Handler<[playing: boolean]> | undefined;
  /** Height: a CSS length ("70vh", default) or a percentage of the width ("56.25%" = 16:9). @tr Yükseklik: bir CSS uzunluğu ("70vh", varsayılan) ya da genişliğin yüzdesi ("56.25%" = 16:9). */
  height?: MaybeFn<string | undefined>;
  /** Motion: "full" (default: Ken Burns zoom + text rise), "zoom", "rise" or false. @tr Hareket: "full" (varsayılan: Ken Burns yakınlaşma + metin yükselişi), "zoom", "rise" ya da false. */
  motion?: MaybeFn<"full" | "zoom" | "rise" | false | undefined>;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: BillboardLabels | undefined;
  /** Extra class on the root. @tr Köke eklenen sınıf. */
  class?: ClassProp;
}

type Trailer = "idle" | "loading" | "playing" | "ended" | "failed";

const volumeOn = /* @__PURE__ */ defineIcon("volume", ["M11 5 6 9H2v6h4l5 4z", "M15.5 8.5a5 5 0 0 1 0 7", "M19 5a10 10 0 0 1 0 14"]);
const volumeOff = /* @__PURE__ */ defineIcon("volume-off", ["M11 5 6 9H2v6h4l5 4z", "m22 9-6 6", "m16 9 6 6"]);

/** `<Billboard title={featured} onPlay={watch} onInfo={(item, el) => openDetail(item, el)} />` */
export function Billboard(props: BillboardProps): Element {
  const T = (): BillboardTitle => val(props.title);
  const L = props.labels ?? {};
  const state = signal<Trailer>("idle");
  const muted = signal(props.muted !== false);
  // the trailer layer stays mounted from its start on (a state change must not make a new video)
  const mounted = computed(() => state() !== "idle");
  const motion = (k: "zoom" | "rise"): boolean => { const m = val(props.motion); return !still(m) && (m == null || m === "full" || m === k); };
  let root!: HTMLElement, stage!: HTMLElement, timer: ReturnType<typeof setTimeout> | undefined, visible = false;
  const video = (): HTMLVideoElement | null => stage?.querySelector("video");

  const canPlay = (): boolean => val(props.autoplay) !== false && !!T().trailer && !quietMedia();
  const start = (): void => { if (state.peek() === "idle" && canPlay()) state.set("loading"); };
  const finish = (failed: boolean): void => {
    const was = state.peek();
    state.set(failed ? "failed" : "ended");
    if (was === "playing") props.onTrailer?.(false);
  };
  const replay = (): void => {
    const v = video();
    if (!v) { state.set("idle"); start(); return; }
    state.set("loading");
    try { v.currentTime = 0; } catch { /* not seekable yet */ }
    void v.play().catch(() => finish(true));
  };
  const toggleMute = (): void => { const m = !muted.peek(); muted.set(m); const v = video(); if (v) v.muted = m; };

  const height = (): Record<string, string> => {
    const v = val(props.height) ?? "70vh";
    return /%$/.test(v) ? { "aspect-ratio": `100 / ${parseFloat(v) || 56.25}` } : { height: v };
  };

  // the cover: a slow zoom while idle (motion engine, an endless alternate loop; still with reduced motion)
  const cover = h(Picture, { src: () => T().image, alt: "", loading: "eager", fit: "cover", class: "m-bb-cover" }) as HTMLElement;
  let zoom: Played | null = null;
  if (motion("zoom")) {
    zoom = play(cover, [{ transform: "scale(1) translate3d(0, 0, 0)" }, { transform: "scale(1.09) translate3d(-1.5%, -1%, 0)" }],
      { duration: 26000, easing: "in-out", iterations: Infinity, direction: "alternate" });
    onCleanup(() => zoom?.cancel());
  }

  const text = h("div", { class: "m-bb-text" },
    () => {
      const x = T();
      return val(props.logo) !== false && x.logo
        ? h("h2", { class: "m-bb-title m-bb-has-logo" }, h(Picture, { class: "m-bb-logo", src: x.logo, alt: x.title, loading: "eager", fit: "contain" }))
        : h("h2", { class: "m-bb-title" }, x.title);
    },
    () => (val(props.synopsis) !== false && T().synopsis
      ? h(ClampText, { class: "m-bb-synopsis", lines: props.lines ?? 3, expandable: false, text: () => T().synopsis }) : null),
    h("div", { class: "m-bb-buttons" },
      () => (val(props.play) !== false
        ? h(Button, { class: "m-bb-play", variant: "primary", size: "lg", icon: playIcon, onClick: () => props.onPlay?.(T()) }, L.play ?? t`Play`) : null),
      () => (val(props.info) !== false
        ? h(Button, { class: "m-bb-info", variant: "secondary", size: "lg", icon: infoIcon, onClick: () => props.onInfo?.(T(), root) }, L.info ?? t`More info`) : null),
    ),
  ) as HTMLElement;

  const side = h("div", { class: "m-bb-side" },
    () => {
      if (val(props.mute) === false) return null;
      const s = state();
      if (s === "loading" || s === "playing") {
        return h(IconButton, { class: "m-bb-sound", shape: "round", inverse: true, icon: () => (muted() ? volumeOff : volumeOn),
          label: L.mute ?? t`Mute`, pressed: muted, onClick: toggleMute });
      }
      return s === "ended" ? h(IconButton, { class: "m-bb-sound", shape: "round", inverse: true, icon: rotateCcw, label: L.replay ?? t`Replay`, onClick: replay }) : null;
    },
    () => (val(props.rating) !== false && T().rating ? h("div", { class: "m-bb-ratingbar" }, h(AgeBadge, { rating: T().rating as string, variant: "glass", class: "m-bb-age" })) : null),
  );

  stage = h("div", { class: "m-bb-stage" },
    h("div", { class: "m-bb-coverbox" }, cover),
    // the trailer: mounted once it should start; seen only while it really plays (cross-fades in and back out)
    () => (mounted() && T().trailer
      ? h(Overlay, { src: T().trailer, type: "video", front: true, layer: 1, class: "m-bb-trailer", opacity: () => (state() === "playing" ? 1 : 0) })
      : null),
    h(Overlay, { effect: "gradient", front: true, layer: 2, class: "m-bb-shade" }),
  ) as HTMLElement;

  root = h("section", {
    class: () => cx("m-bb", `m-bb-${state()}`, state() === "playing" && "is-playing", val(props.class)),
    "aria-label": () => T().title, style: height,
  }, stage, h("div", { class: "m-bb-content" }, text), side) as HTMLElement;

  // the video's own events (they do not bubble: listened in the capture phase on the stage)
  listen(stage, {
    play: (e: Event) => {
      const v = e.target as HTMLVideoElement;
      v.loop = false;
      // the Overlay plays it again when it scrolls back into view: an ended or failed trailer stays put
      if (state.peek() === "ended" || state.peek() === "failed" || !visible) v.pause();
    },
    playing: (e: Event) => {
      (e.target as HTMLVideoElement).muted = muted.peek();
      if (state.peek() !== "playing") { state.set("playing"); props.onTrailer?.(true); }
    },
    ended: () => finish(false),
    error: () => finish(true),
  }, true);

  // on screen: the trailer starts after the delay; off screen it pauses
  whenVisible(root, (v) => {
    visible = v;
    clearTimeout(timer);
    if (v) {
      if (state.peek() === "idle") timer = later(start, props.delay ?? 1200);
    } else video()?.pause();
  }, { threshold: 0.35 });

  // the text rises in, one part after another
  if (motion("rise")) {
    queueMicrotask(() => {
      [...text.children].forEach((el, i) => play(el, [{ opacity: 0, transform: "translateY(24px)" }, { opacity: 1, transform: "translateY(0px)" }],
        { duration: 900, delay: 150 + i * 120, easing: "expo", fill: "backwards" }));
    });
  }
  return root;
}
