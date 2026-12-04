// TheaterPlayer (march/video): the watch page of a video site. A VideoPlayer (march/player) beside a side column with
// the chapters of the video (the one playing marked, a press seeks) and the queue of what plays next (Autoplay switch);
// under the player the timestamped comments (TimedComments: avatars along the track, the one at the time pops up, a
// field adds one at the moment you started typing) whose avatars also sit on the Seekbar. The theater button (and the
// T key) widens the player to the whole row and moves the side column under it. At the end UpNext counts down to the
// next video. Every part can be turned off (`parts`), every text replaced (`labels`), every motion stopped.
//
// Semantic pseudocode (semantic-map vocabulary):
//   READ prop items, current, theater, autoplay, comments, parts, labels, motion
//   STATE current id, theater (bind), autoplay (bind)
//   DERIVE item, next, chapter at the time, Seekbar marks from comments
//   COMPOSE VideoPlayer, IconButton, ListRow, Picture, Toggle, UpNext, TimedComments, SectionLabel
//   ON key t (own root, not in a field) → toggle theater
//   REACT ended → UpNext (autoplay) ; theater → class + EMIT theaterChange
//   FORMAT duration     TRANSLATE text     RESPECT reduced-motion [still()]
//   EMIT itemChange, theaterChange, autoplayChange, comment
import "./theater-player.css";
import { h } from "../../../dom/h.ts";
import { signal, computed, effect, untrack } from "../../../core/reactive.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, glyph, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import type { Handler } from "../../../core/util.ts";
import { formatDuration } from "../../../ui/format.ts";
import { still } from "../../../motion/engine/parts.ts";
import { defineIcon } from "../../../icons/svg.ts";
import type { VideoHandle } from "../../../av/types.ts";
import type { Chapter, Thumbnail } from "../../../captions/model.ts";
import { VideoPlayer, type VideoPlayerProps } from "../../player/video-player/index.ts";
import type { CaptionTrackRef } from "../../player/caption-overlay/index.ts";
import { TimedComments, type TimedComment } from "../../player/timed-comments/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { ListRow } from "../../data/list-row/index.ts";
import { Picture } from "../../media/picture/index.ts";
import { Toggle } from "../../forms/toggle/index.ts";
import { SectionLabel } from "../../typography/section-label/index.ts";
import { UpNext } from "../up-next/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One video of a TheaterPlayer. @tr TheaterPlayer'ın bir videosu. */
export interface TheaterItem {
  id: string | number;
  title: string;
  src: string;
  /** Picture before it plays and in the queue. @tr Oynamadan önceki ve kuyruktaki görsel. */
  poster?: string | undefined;
  /** Who published it (queue line). @tr Yayınlayan (kuyruk satırı). */
  channel?: string | undefined;
  /** Length in seconds (queue). @tr Süre (saniye). */
  duration?: number | undefined;
  chapters?: readonly Chapter[] | undefined;
  thumbnails?: readonly Thumbnail[] | string | undefined;
  tracks?: readonly CaptionTrackRef[] | undefined;
  /** Timestamped comments. @tr Zamanlı yorumlar. */
  comments?: readonly TimedComment[] | undefined;
}

/** Parts that can be turned off (each default true). @tr Kapatılabilir parçalar (her biri varsayılan true). */
export interface TheaterPlayerParts { theater?: boolean; chapters?: boolean; queue?: boolean; comments?: boolean; upNext?: boolean; marks?: boolean }

/** Every text of a TheaterPlayer. @tr TheaterPlayer'ın her metni. */
export interface TheaterPlayerLabels {
  theater?: string; exitTheater?: string; chapters?: string; queue?: string; autoplay?: string; comments?: string;
}

export interface TheaterPlayerProps {
  /** The videos: the one playing and the queue after it. @tr Videolar: oynayan ve ardındaki kuyruk. */
  items: MaybeFn<readonly TheaterItem[]>;
  /** The id playing (default the first). @tr Oynayan kimlik (varsayılan ilk). */
  current?: MaybeFn<string | number | null | undefined>;
  /** Called when another video starts. @tr Başka bir video başlayınca çağrılır. */
  onItemChange?: Handler<[item: TheaterItem]> | undefined;
  /** Theater mode (the player takes the whole row); `bind:theater`. @tr Sinema modu; `bind:theater`. */
  theater?: MaybeFn<boolean | undefined>;
  /** Called with the new theater mode. @tr Yeni sinema moduyla çağrılır. */
  onTheaterChange?: Handler<[on: boolean]> | undefined;
  /** Play the next video at the end (default true); `bind:autoplay`. @tr Sonunda sıradakini oynat (varsayılan true). */
  autoplay?: MaybeFn<boolean | undefined>;
  /** Called with the new autoplay choice. @tr Yeni otomatik oynatma seçimiyle çağrılır. */
  onAutoplayChange?: Handler<[on: boolean]> | undefined;
  /** A comment was added at a time (show the field). @tr Bir zamana yorum eklendi (alanı gösterir). */
  onComment?: Handler<[text: string, seconds: number, item: TheaterItem]> | undefined;
  /** The viewer for the comment field. @tr Yorum alanı için izleyici. */
  me?: { name: string; avatar?: string | undefined } | undefined;
  /** Seconds of the Up next countdown at the end (8). @tr Sondaki geri sayım (8 sn). */
  upNextSeconds?: MaybeFn<number | undefined>;
  /** Parts to turn off. @tr Kapatılacak parçalar. */
  parts?: TheaterPlayerParts | undefined;
  /** More VideoPlayer props. @tr Diğer VideoPlayer prop'ları. */
  player?: Partial<VideoPlayerProps> | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: TheaterPlayerLabels | undefined;
  /** false: no motion; reduced motion is respected. @tr false: hareket yok. */
  motion?: MaybeFn<boolean | undefined>;
  /** Extra class on the root. @tr Köke eklenen sınıf. */
  class?: ClassProp;
  /** Writes `theater` back (bind:theater). @tr `theater`'ı geri yazar. */
  setTheater?: ((on: boolean) => void) | undefined;
  /** Writes `autoplay` back (bind:autoplay). @tr `autoplay`'i geri yazar. */
  setAutoplay?: ((on: boolean) => void) | undefined;
}

const theaterIcon = /* @__PURE__ */ defineIcon("th-theater", ["b:2,6,20,12,2", "M6 10v4", "M18 10v4"]);
const narrowIcon = /* @__PURE__ */ defineIcon("th-narrow", ["b:5,6,14,12,2", "M2 10v4", "M22 10v4"]);
const inField = (e: KeyboardEvent): boolean => { const el = e.target as HTMLElement | null; return !!el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable); };

/** `<TheaterPlayer items={videos} bind:theater={$wide} onComment={(text, s) => post(text, s)} />` */
export function TheaterPlayer(props: TheaterPlayerProps): Element {
  const L = (): TheaterPlayerLabels => props.labels ?? {};
  const on = (k: keyof TheaterPlayerParts): boolean => props.parts?.[k] !== false;
  const items = (): readonly TheaterItem[] => val(props.items) ?? [];
  const currentId = signal<string | number | null>(untrack(() => val(props.current)) ?? null);
  effect(() => { const c = val(props.current); if (c != null) untrack(() => currentId.set(c)); });
  const index = computed(() => { const i = items().findIndex((x) => x.id === currentId()); return i < 0 ? 0 : i; });
  const item = computed((): TheaterItem | null => items()[index()] ?? null);
  const queue = computed(() => items().slice(index() + 1));
  const next = computed((): TheaterItem | null => queue()[0] ?? null);

  const wide = signal(!!untrack(() => val(props.theater)));
  effect(() => { const v = val(props.theater); if (v !== undefined) untrack(() => wide.set(!!v)); });
  const setWide = (v: boolean): void => { wide.set(v); props.setTheater?.(v); props.onTheaterChange?.(v); };
  const auto = signal(untrack(() => val(props.autoplay)) !== false);
  effect(() => { const v = val(props.autoplay); if (v !== undefined) untrack(() => auto.set(v)); });
  const setAuto = (v: boolean): void => { auto.set(v); props.setAutoplay?.(v); props.onAutoplayChange?.(v); };

  const handle = signal<VideoHandle | null>(null);
  const ended = signal(false), cancelled = signal(false);
  const bind = (p: VideoHandle): void => {
    if (handle.peek() === p) return;
    handle.set(p);
    p.on("ended", () => ended.set(true));
    p.on("play", () => ended.set(false));
  };
  const start = (it: TheaterItem): void => { currentId.set(it.id); };
  effect(() => { const it = item(); if (it) untrack(() => { ended.set(false); cancelled.set(false); props.onItemChange?.(it); }); });

  const chapterNow = computed((): Chapter | null => {
    const p = handle(), list = item()?.chapters ?? [];
    if (!p || !list.length) return null;
    const s = p.time();
    let hit: Chapter | null = null;
    for (const c of list) if (c.start <= s) hit = c;
    return hit;
  });

  const theaterBtn = (): unknown => h(IconButton, {
    class: "m-vp-btn m-th-theater-btn", size: "sm", inverse: true, pressed: wide,
    icon: () => glyph(wide() ? narrowIcon : theaterIcon), label: () => (wide() ? L().exitTheater ?? t`Default view` : L().theater ?? t`Theater mode`),
    onClick: () => setWide(!wide.peek()),
  });

  const overlay = (p: VideoHandle): unknown => untrack(() => (bind(p), on("upNext") ? h(UpNext, {
    class: "m-th-upnext", open: () => ended() && auto() && !cancelled() && !!next(), seconds: () => val(props.upNextSeconds) ?? 8,
    item: () => { const n = next(); return { title: n?.title ?? "", subtitle: n?.channel, image: n?.poster, duration: n?.duration }; },
    onPlay: () => { const n = next.peek(); if (n) start(n); }, onCancel: () => cancelled.set(true),
    motion: () => (still(props.motion) ? false : undefined),
  }) : null));

  const chapters = (): unknown => {
    const list = item()?.chapters ?? [];
    if (!on("chapters") || !list.length) return null;
    return h("section", { class: "m-th-chapters", "aria-label": L().chapters ?? t`Chapters` },
      h(SectionLabel, { as: "h3", class: "m-th-heading", label: L().chapters ?? t`Chapters` }),
      h("ol", { class: "m-th-list" }, list.map((c) => h(ListRow, {
        as: "li", class: "m-th-chapter", size: "sm", interactive: true, active: () => chapterNow() === c,
        lead: h("span", { class: "m-th-time" }, formatDuration(c.start * 1000)), title: c.title,
        onClick: () => { const p = handle.peek(); if (p) { p.seek(c.start); p.play().catch(() => {}); } },
      }))));
  };
  const queueList = (): unknown => {
    if (!on("queue")) return null;
    const list = queue();
    return h("section", { class: "m-th-queue", "aria-label": L().queue ?? t`Up next` },
      h("div", { class: "m-th-queue-head" },
        h(SectionLabel, { as: "h3", class: "m-th-heading", label: L().queue ?? t`Up next` }),
        h(Toggle, { class: "m-th-autoplay", size: "sm", value: auto, onChange: (v: boolean | null) => setAuto(!!v), label: L().autoplay ?? t`Autoplay` })),
      h("ol", { class: "m-th-list" }, list.map((it) => h(ListRow, {
        as: "li", class: "m-th-next", size: "sm", interactive: true, align: "start",
        lead: h("span", { class: "m-th-thumb" },
          it.poster ? h(Picture, { src: it.poster, alt: "", fit: "cover", class: "m-th-pic" }) : null,
          it.duration ? h("span", { class: "m-th-len" }, formatDuration(it.duration * 1000)) : null),
        title: it.title, sub: it.channel ?? null, onClick: () => start(it),
      }))));
  };

  const vp = props.player ?? {};
  return h("div", {
    class: () => cx("m-th", wide() && "is-theater", val(props.class)),
    onKeyDown: (e: KeyboardEvent) => { if ((e.key === "t" || e.key === "T") && on("theater") && !e.ctrlKey && !e.metaKey && !e.altKey && !inField(e)) { e.preventDefault(); setWide(!wide.peek()); } },
  },
  h("div", { class: "m-th-main" },
    h(VideoPlayer, {
      ...vp,
      class: cx("m-th-video", vp.class as string | undefined),
      src: () => item()?.src, poster: () => item()?.poster, title: () => item()?.title, tracks: () => item()?.tracks,
      get chapters() { return item()?.chapters; },
      get thumbnails() { return item()?.thumbnails; },
      marks: () => (on("marks") && on("comments") ? (item()?.comments ?? []).map((c) => ({ time: c.time, label: `${c.name}: ${c.text}`, avatar: c.avatar })) : vp.marks ? val(vp.marks) : undefined),
      motion: props.motion,
      onReady: (p: VideoHandle) => { bind(p); vp.onReady?.(p); },
      overlay,
      controlsEnd: (p: VideoHandle) => (bind(p), on("theater") ? theaterBtn() : null),
    }),
    () => (on("comments") && handle() ? h("section", { class: "m-th-comments", "aria-label": L().comments ?? t`Comments` },
      h(TimedComments, {
        player: handle()!, comments: () => item()?.comments ?? [], me: props.me, add: !!props.onComment,
        onAdd: (text: string, s: number) => { const it = item.peek(); if (it) props.onComment?.(text, s, it); },
        motion: () => !still(props.motion),
      })) : null)),
  h("aside", { class: "m-th-side" }, chapters, queueList)) as Element;
}
