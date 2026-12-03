// AudioPlayer's shared chrome: the context every variant gets (player, queue, metadata, texts, parts, motion) and the
// parts drawn once for all of them (cover, title / artist, transport row, seek row, volume / speed / queue / sleep /
// download). A variant file only arranges these and adds its own scene (a record, a cassette, a pill…).
import { computed, untrack, type Accessor, type Signal } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t } from "../../../core/i18n.ts";
import { cx, val, type MaybeFn } from "../../../ui/util.ts";
import { ownPart, hasPart } from "../../../ui/parts.ts";
import { lazy } from "../../../dom/lazy.ts";
import { defineIcon } from "../../../icons/svg.ts";
import { glyph } from "../../../ui/util.ts";
import { moon } from "../../../icons/glyphs/moon.ts";
import { list as listIcon } from "../../../icons/glyphs/list.ts";
import { music } from "../../../icons/glyphs/music.ts";
import { still } from "../../../motion/engine/parts.ts";
import { formatTime } from "../../../av/time.ts";
import type { MediaPlayerHandle } from "../../../av/index.ts";
import type { SleepTimer } from "../../../av/playback.ts";
import type { MediaItem, MediaPlayer, Queue } from "../../../av/types.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Menu } from "../../actions/menu/index.ts";
import { Picture } from "../../media/picture/index.ts";
import { OverflowText } from "../../typography/overflow-text/index.ts";
import { Popover } from "../../overlays/popover/index.ts";
import { PlayButton } from "../play-button/index.ts";
import { Seekbar } from "../seekbar/index.ts";
import { TimeDisplay } from "../time-display/index.ts";
import { VolumeControl } from "../volume-control/index.ts";
import { SpeedControl } from "../speed-control/index.ts";
import type { AudioPlayerProps, AudioPlayerLabels, AudioPlayerControl, AudioPlayerAnimationName, AudioPlayerAnimation } from "./types.ts";

// the queue list is a heavy part opened on demand: loaded the first time the queue button is pressed
const Playlist = lazy(() => import("../playlist/index.ts"), { pick: "Playlist", placeholder: "table" });

export const prevIcon = /* @__PURE__ */ defineIcon("track-prev", ["M19 20 9 12l10-8v16Z", "M5 19V5"]);
export const nextIcon = /* @__PURE__ */ defineIcon("track-next", ["m5 4 10 8-10 8V4Z", "M19 5v14"]);
export const backIcon = /* @__PURE__ */ defineIcon("skip-back-sec", ["M3 12a9 9 0 1 0 3-6.7L3 8", "M3 3v5h5"]);
export const forwardIcon = /* @__PURE__ */ defineIcon("skip-forward-sec", ["M21 12a9 9 0 1 1-3-6.7L21 8", "M21 3v5h-5"]);
export const bookmarkIcon = /* @__PURE__ */ defineIcon("bookmark", ["M19 21 12 16 5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2Z"]);
export const closeIcon = /* @__PURE__ */ defineIcon("close-x", ["M18 6 6 18", "M6 6l12 12"]);

/**
 * What every slot function and `onReady` get: the player, the queue and the shown metadata.
 * @tr Her yuva işlevinin ve `onReady`'nin aldığı: oynatıcı, sıra ve gösterilen üst veri.
 */
export interface AudioPlayerApi {
  readonly player: MediaPlayer;
  readonly queue: Queue | null;
  /** The item playing, with the tags read from the file merged in. @tr Çalan öğe (dosyadan okunan etiketlerle). */
  readonly item: Accessor<MediaItem | null>;
  readonly title: Accessor<string>;
  readonly artist: Accessor<string>;
  readonly cover: Accessor<string | undefined>;
  next(): boolean;
  prev(): boolean;
}

/** The context of the variants (internal). */
export interface Ctx extends AudioPlayerApi {
  readonly props: AudioPlayerProps;
  /** Own texts merged over the defaults. */
  text<K extends keyof AudioPlayerLabels>(k: K): string;
  /** A replaceable region: unset → the default, false → nothing, a node, or `(api) => node`. */
  part(p: unknown, def: () => unknown): unknown;
  /** Is a control of the control set shown? */
  has(c: AudioPlayerControl): boolean;
  /** Nothing moves (motion={false} or reduced motion). */
  still(): boolean;
  /** A named animation: the default, your function, or null when off. */
  anim(name: AudioPlayerAnimationName): AudioPlayerAnimation | null;
  readonly hasNext: Accessor<boolean>;
  readonly hasPrev: Accessor<boolean>;
  /** The running sleep timer (null when none). */
  readonly sleep: Signal<SleepTimer | null>;
  setSleep(minutes: number | "end" | null): void;
  /** Can a sleep timer run (a mediaPlayer() handle with volume layers)? */
  readonly sleepable: boolean;
  /** The sleep timer paused the player (the audiobook rewinds on the next play); reset by the reader. */
  readonly slept: Signal<boolean>;
  /** The cover colours as CSS variables (theme="cover"), for parts drawn outside the root (the now-playing sheet). */
  readonly vars: Signal<Record<string, string> | null>;
  /** Close a sticky mini player (null when not docked). */
  readonly close: (() => void) | null;
}

const DEFAULTS: { [K in keyof AudioPlayerLabels]-?: () => string } = {
  region: () => t`Audio player`, untitled: () => t`Untitled`, prev: () => t`Previous track`, next: () => t`Next track`,
  back: () => t`Back`, forward: () => t`Forward`, queue: () => t`Queue`, sleep: () => t`Sleep timer`,
  sleepOff: () => t`Turn the timer off`, endOfTrack: () => t`End of track`, nowPlaying: () => t`Now playing`,
  expand: () => t`Open the player`, close: () => t`Close the player`, speed: () => t`Playback speed`,
  unheard: () => t`Not listened to yet`, voice: () => t`Voice message`, chapters: () => t`Chapters`,
  bookmarks: () => t`Bookmarks`, addBookmark: () => t`Add a bookmark`, note: () => t`Note`, removeBookmark: () => t`Remove the bookmark`,
  lyrics: () => t`Lyrics`, upNext: () => t`Up next`, swipe: () => t`Swipe the card for the next track`,
  story: () => t`Tap the sides to change the track, hold to pause`, rewound: () => t`Rewound`, noBookmarks: () => t`No bookmarks yet`,
  download: () => t`Download`,
};

export function makeText(props: AudioPlayerProps): Ctx["text"] {
  return (k) => {
    const own = props.labels?.[k];
    return typeof own === "string" ? own : DEFAULTS[k]();
  };
}

/** A slot: unset → default, false → nothing, a function → called with the api, a node → itself. */
export function slotOf(api: () => AudioPlayerApi): Ctx["part"] {
  return (p, def) => (typeof p === "function" ? (p as (a: AudioPlayerApi) => unknown)(api()) : ownPart(p, def));
}

export const motionOff = (props: AudioPlayerProps): boolean => still(props.motion);

/** "1:23 left" style helper for the sleep trigger. */
const left = (s: number): string => formatTime(Math.ceil(s));

// ------------------------------------------------------------------ parts

/** The cover: the item's image, a placeholder tile with a note, or the `cover` slot. */
export function Cover(ctx: Ctx, cls?: string): unknown {
  return h("div", { class: cx("m-ap-cover", cls) }, ctx.part(typeof ctx.props.cover === "string" ? undefined : ctx.props.cover, () => () => {
    const src = ctx.cover();
    return src ? h(Picture, { src, alt: "", fit: "cover", class: "m-ap-cover-img" }) : h("span", { class: "m-ap-cover-none", "aria-hidden": "true" }, glyph(music));
  }));
}

/** Title (scrolls when it does not fit) and artist, or the `meta` slot. */
export function Meta(ctx: Ctx, cls?: string): unknown {
  return ctx.part(ctx.props.meta, () => h("div", { class: cx("m-ap-meta", cls) },
    h(OverflowText, { class: "m-ap-title", text: ctx.title }),
    () => (ctx.artist() ? h("span", { class: "m-ap-artist" }, ctx.artist) : null)));
}

export interface TransportOptions { size?: "sm" | "md" | "lg" | "xl"; play?: "solid" | "soft" | "ghost" | "glass"; skip?: boolean; inverse?: boolean }

/** prev · −N s · PlayButton · +N s · next (each one as the control set and the queue allow). */
export function Transport(ctx: Ctx, o: TransportOptions = {}): Element {
  const p = ctx.player, inverse = o.inverse ?? false;
  const small = o.size === "sm" ? "sm" : "md";
  const back = ctx.props.skipBack ?? 10, fwd = ctx.props.skipForward ?? 30;
  const skip = o.skip ?? ctx.has("skip");
  return h("div", { class: "m-ap-transport" },
    ctx.part(ctx.props.controlsStart, () => null),
    ctx.has("prev") && ctx.queue ? h(IconButton, { class: "m-ap-prev m-ap-flip", icon: prevIcon, size: small, inverse, label: () => ctx.text("prev"), disabled: () => !ctx.hasPrev(), onClick: () => ctx.prev() }) : null,
    skip && back ? h(IconButton, { class: "m-ap-back m-ap-flip", size: small, inverse, label: () => `${ctx.text("back")} ${back} s`, onClick: () => p.skip(-back) },
      h("span", { class: "m-ap-skip-n", "aria-hidden": "true" }, String(back))) : null,
    h(PlayButton, { player: p, size: o.size ?? "lg", variant: o.play ?? "solid", class: "m-ap-play", motion: ctx.still() ? false : undefined }),
    skip && fwd ? h(IconButton, { class: "m-ap-fwd m-ap-flip", size: small, inverse, label: () => `${ctx.text("forward")} ${fwd} s`, onClick: () => p.skip(fwd) },
      h("span", { class: "m-ap-skip-n", "aria-hidden": "true" }, String(fwd))) : null,
    ctx.has("next") && ctx.queue ? h(IconButton, { class: "m-ap-next m-ap-flip", icon: nextIcon, size: small, inverse, label: () => ctx.text("next"), disabled: () => !ctx.hasNext(), onClick: () => ctx.next() }) : null,
    ctx.part(ctx.props.controlsEnd, () => null));
}

/** The Seekbar with the time under it (elapsed / remaining). */
export function SeekRow(ctx: Ctx, o: { size?: "sm" | "md" | "lg"; time?: boolean; marks?: () => readonly { time: number; label?: string | undefined }[]; color?: string | undefined } = {}): Element {
  return h("div", { class: "m-ap-seek" },
    ctx.has("seek") ? h(Seekbar, { player: ctx.player, size: o.size ?? "md", motion: ctx.still() ? false : undefined, color: ctx.props.color, marks: o.marks }) : null,
    (o.time ?? ctx.has("time")) ? h("div", { class: "m-ap-times" },
      h(TimeDisplay, { player: ctx.player, size: "sm", mode: "elapsed", toggle: false, class: "m-ap-elapsed" }),
      h(TimeDisplay, { player: ctx.player, size: "sm", mode: "remaining", toggle: false, class: "m-ap-remaining" })) : null);
}

/** Volume, speed, sleep, queue, download, own actions: the tools at the end of a full player. */
export function Tools(ctx: Ctx, o: { inverse?: boolean } = {}): Element {
  const inverse = o.inverse ?? false;
  return h("div", { class: "m-ap-tools" },
    ctx.has("volume") ? h(VolumeControl, { player: ctx.player, compact: true, size: "sm", inverse, color: ctx.props.color, motion: ctx.still() ? false : undefined }) : null,
    ctx.has("speed") ? h(SpeedControl, { player: ctx.player, compact: true, size: "sm", inverse, color: ctx.props.color, motion: ctx.still() ? false : undefined }) : null,
    ctx.has("sleep") && ctx.sleepable ? SleepMenu(ctx) : null,
    ctx.has("queue") && ctx.queue ? QueueButton(ctx, inverse) : null,
    Download(ctx),
    ctx.part(ctx.props.actions, () => null));
}

/** The sleep timer: a Menu of minutes / end of track / off; the trigger counts down. */
export function SleepMenu(ctx: Ctx): unknown {
  const opts = ctx.props.sleepOptions ?? [15, 30, 45, 60];
  const remaining = computed(() => { const s = ctx.sleep(); return s && s.active() ? s.remaining() : null; });
  return h(Menu, {
    label: () => ctx.text("sleep"), variant: "ghost", size: "sm", class: () => cx("m-ap-sleep", remaining() != null && "is-on"),
    trigger: h("span", { class: "m-ap-trigger" }, glyph(moon), () => { const s = remaining(); return s != null ? h("span", { class: "m-ap-trigger-text" }, left(s)) : null; }),
    items: () => [
      ...opts.map((m) => ({ label: t`${m} min`, checked: false, onSelect: () => ctx.setSleep(m) })),
      { label: ctx.text("endOfTrack"), onSelect: () => ctx.setSleep("end") },
      ...(remaining() != null ? ["-" as const, { label: ctx.text("sleepOff"), onSelect: () => ctx.setSleep(null) }] : []),
    ],
  });
}

/** The queue: a button that opens the Playlist (loaded on demand) beside it. */
export function QueueButton(ctx: Ctx, inverse = false): unknown {
  const q = ctx.queue!;
  if (ctx.props.onQueue) return h(IconButton, { class: "m-ap-queue", icon: listIcon, size: "sm", inverse, label: () => ctx.text("queue"), onClick: () => ctx.props.onQueue?.(q) });
  return h(Popover, {
    trigger: h(IconButton, { class: "m-ap-queue", icon: listIcon, size: "sm", inverse, label: () => ctx.text("queue") }),
    title: () => ctx.text("upNext"), placement: "top-end", flush: true, width: "md", panelClass: "m-ap-queue-panel",
    children: () => h(Playlist, { queue: q, player: ctx.player, connect: false, controls: ["shuffle", "repeat"], motion: ctx.still() ? false : undefined }),
  });
}

/** The `download` slot: a node, or `(item) => node` (an OfflineButton from the media library). */
export function Download(ctx: Ctx): unknown {
  const d = ctx.props.download;
  if (d == null || d === false) return null;
  return h("span", { class: "m-ap-download" }, typeof d === "function" ? () => { const it = ctx.item(); return it ? (d as (i: MediaItem) => unknown)(it) : null; } : d);
}

/** Is the player a mediaPlayer() handle (volume layers: sleep fade, crossfade, ducking)? */
export const isHandle = (p: MediaPlayer): p is MediaPlayerHandle => typeof (p as MediaPlayerHandle).attenuate === "function";

/** The control set: unset / true = all, false = none, a list = only those. */
export const hasControl = (o: MaybeFn<boolean | readonly AudioPlayerControl[] | undefined>, c: AudioPlayerControl): boolean => hasPart(o, c);

/** The read-only number of the current item in the queue ("2 / 5"). */
export const position = (q: Queue | null): string => (q ? `${untrack(q.index) + 1} / ${untrack(q.items).length}` : "");

export { val };
