// AudioPlayer (march/player): one audio player in twelve looks — full, compact (podcast lists), mini (a docked bar that
// keeps playing across route changes and opens the now-playing screen), voice (a chat voice message that lowers the
// music), vinyl (a record on a JogWheel with a tonearm), cassette (two reels trading tape), now-playing (blurred cover,
// breathing art, lyrics), island (a pill that springs open), stack (swipe the card for the next track), widget (home
// screen s / m / l), story (segments, tap the sides, hold to pause) and audiobook (chapters, bookmarks with notes, sleep
// timer with a rewind, speed per book). It composes the media controls (PlayButton, Seekbar, TimeDisplay,
// VolumeControl, SpeedControl, JogWheel), drives a MediaPlayer (its own or yours) and a Queue (march/av), colours itself
// from the cover (march/av/palette) and wires the playback helpers (march/av/playback) by props. Every region is a
// slot, every text a label, every named animation replaceable; motion={false} keeps it still.
import "./audio-player.css";
import { signal, computed, effect, untrack, batch, createRoot, getOwner, runWithOwner, onCleanup, provide, type Owner } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { openLayer } from "../../../dom/portal.ts";
import { messages } from "../../../core/i18n.ts";
import { val, cx, rest } from "../../../ui/util.ts";
import { setStyle } from "../../../motion/env.ts";
import { play } from "../../../motion/play.ts";
import { announce } from "../../../managers/announcer/index.ts";
import { audio } from "../../../managers/audio/index.ts";
import { mediaPlayer, queue as makeQueue, connectQueue } from "../../../av/index.ts";
import { playerContext } from "../../../av/context.ts";
import type { SleepTimer } from "../../../av/playback.ts";
import type { MediaItem, MediaPlayer, Queue } from "../../../av/types.ts";
import { makeText, slotOf, motionOff, isHandle, hasControl, type Ctx, type AudioPlayerApi } from "./shared.ts";
import type { AudioPlayerProps, AudioPlayerVariant, AudioPlayerAnimationName, AudioPlayerAnimation } from "./types.ts";
import { DEFAULT_ANIMATIONS } from "./motion.ts";
import { full } from "./variants/full.ts";
import { compact } from "./variants/compact.ts";
import { mini } from "./variants/mini.ts";
import { voice } from "./variants/voice.ts";
import { vinyl } from "./variants/vinyl.ts";
import { cassette } from "./variants/cassette.ts";
import { nowPlaying } from "./variants/now-playing.ts";
import { island } from "./variants/island.ts";
import { stack } from "./variants/stack.ts";
import { widget } from "./variants/widget.ts";
import { story } from "./variants/story.ts";
import { audiobook } from "./variants/audiobook.ts";
import tr from "./tr.ts";

messages("tr", tr);

export type { AudioPlayerProps, AudioPlayerVariant, AudioPlayerControl, AudioPlayerAnimation, AudioPlayerAnimationName, AudioPlayerLabels, AudioPlayerSlot, AudioBookmark } from "./types.ts";
export type { AudioPlayerApi } from "./shared.ts";

const VARIANTS: Record<AudioPlayerVariant, (ctx: Ctx) => unknown> = {
  full, compact, mini, voice, vinyl, cassette, "now-playing": nowPlaying, island, stack, widget, story, audiobook,
};

const OWN = ["src", "item", "items", "queue", "start", "player", "onReady", "readTags", "virtual", "variant", "size", "sticky", "theme", "color",
  "controls", "skipBack", "skipForward", "keys", "session", "resume", "gapless", "crossfade", "sleepOptions", "exclusive", "mix", "duck", "background",
  "download", "top", "actions", "controlsStart", "controlsEnd", "cover", "meta", "footer", "waveform", "peaks", "unheard", "setUnheard", "rates",
  "level", "lyrics", "bookmarks", "setBookmarks", "rewind", "book", "onQueue", "onTrackChange", "onPlay", "onPause", "onEnded", "onTimeUpdate",
  "onExpand", "onClose", "motion", "animations", "labels", "class"];

// sticky mini players by key: they live in their own root under the app's root owner, so a route change (which
// disposes the page's owner) leaves them playing
const docked = new Map<string, { close(): void }>();

/**
 * Close (and stop) a sticky mini player. @tr Yapışkan mini oynatıcıyı kapat (ve durdur).
 */
export function closeStickyPlayer(key = "audio"): void { docked.get(key)?.close(); }
/** Is a sticky mini player open under this key? @tr Bu anahtarla açık bir yapışkan mini oynatıcı var mı? */
export const hasStickyPlayer = (key = "audio"): boolean => docked.has(key);

/**
 * `<AudioPlayer src="/media/song.mp3" />`, `<AudioPlayer items={tracks} variant="vinyl" theme="cover" />`,
 * `<AudioPlayer player={appPlayer} variant="mini" sticky />`, `<AudioPlayer item={msg} variant="voice" bind:unheard={$new} />`.
 */
export function AudioPlayer(props: AudioPlayerProps): unknown {
  const key = props.sticky ? (typeof props.sticky === "string" ? props.sticky : "audio") : null;
  if (key && (untrack(() => val(props.variant)) ?? "full") === "mini") return dock(key, props);
  return build(props, null);
}

function dock(key: string, props: AudioPlayerProps): null {
  // a second sticky player with the same key leaves the playing one in place
  if (docked.has(key)) return null;
  let top: Owner | null = getOwner();
  while (top?.parent) top = top.parent;
  createRoot((dispose) => {
    let off: () => void = () => {};
    const close = (): void => { if (docked.get(key) !== entry) return; docked.delete(key); off(); dispose(); props.onClose?.(); };
    const entry = { close };
    docked.set(key, entry);
    const node = build(props, close);
    off = openLayer("popover", h("div", { class: "m-ap-dock" }, node));
  }, top);
  return null;
}

function build(props: AudioPlayerProps, close: (() => void) | null): Element {
  const variant = (): AudioPlayerVariant => val(props.variant) ?? "full";
  const first = untrack(variant);
  const owner = getOwner();

  // ---- the player: yours, or our own (registered with the AudioManager: exclusive / mix / duck / background)
  const duck = props.duck ?? (first === "voice" ? true : undefined);
  const given = props.player;
  const player: MediaPlayer = given ?? mediaPlayer(null, {
    manager: { mix: !!props.mix || props.exclusive === false, ...(duck ? { duck } : {}), ...(props.background ? { background: props.background } : {}) },
  });
  if (given && duck) onCleanup(audio().duck(given, typeof duck === "object" ? duck : {}));
  provide(playerContext, player);
  let mediaEl: Element | null = null;
  if (!given && !props.virtual) {
    mediaEl = h("audio", { class: "m-ap-media", preload: "metadata" });
    // a real media element only (a test DOM has none): otherwise the player runs virtually
    if (typeof (mediaEl as HTMLMediaElement).play === "function" && typeof (mediaEl as HTMLMediaElement).canPlayType === "function") player.attach(mediaEl as HTMLMediaElement);
  }

  // ---- the queue
  const qp = props.queue ?? props.items;
  const q: Queue | null = !qp ? null : Array.isArray(qp) ? makeQueue([...(qp as MediaItem[])], { start: props.start ?? 0 }) : (qp as Queue);
  let link: { next(): boolean; prev(): boolean } | null = null;
  if (q) {
    const fade = props.crossfade, gap = props.gapless;
    if ((fade || gap) && isHandle(player)) {
      // gapless / crossfade connect the queue themselves (march/av/playback, loaded on demand)
      const c = untrack(q.current);
      if (c) player.load(c);
      link = { next: () => q.next(), prev: () => q.prev() };
      void import("../../../av/playback.ts").then((m) => runWithOwner(owner, () => {
        if (fade) m.crossfade(player, q, typeof fade === "number" ? { duration: fade } : fade);
        else m.gapless(player, q, typeof gap === "object" ? gap : {});
      }));
    } else link = connectQueue(player, q);
  } else {
    // one item (or a src): load it when it changes
    effect(() => {
      const it = val(props.item) ?? (val(props.src) ? { src: val(props.src) as string } : null);
      if (!it) return;
      untrack(() => { const cur = player.item(); if (!cur || cur.src !== it.src || cur !== it) { if (!cur || cur.src !== it.src) player.load(it); } });
    });
  }

  // ---- metadata: the item, else the file's tags (lazy), else the file name
  const tags = signal<{ title?: string | undefined; artist?: string | undefined; album?: string | undefined; cover?: string | undefined; chapters?: MediaItem["chapters"] } | null>(null);
  if (props.readTags) {
    let url: string | undefined;
    const drop = (): void => { if (url) URL.revokeObjectURL(url); url = undefined; };
    onCleanup(drop);
    effect(() => {
      const it = player.item();
      untrack(() => {
        tags.set(null); drop();
        if (!it?.src || (it.title && it.cover)) return;
        const src = it.src;
        void import("../../../captions/formats/tags.ts").then(async (m) => {
          const tg = await m.readTagsFrom(src);
          if (untrack(player.item)?.src !== src) return;
          url = m.coverUrl(tg);
          tags.set({ title: tg.title, artist: tg.artist, album: tg.album, cover: url, chapters: tg.chapters });
        }).catch(() => { /* no tags: keep the item's */ });
      });
    });
  }
  const item = computed<MediaItem | null>(() => {
    const it = player.item(), tg = tags();
    if (!it) return null;
    if (!tg) return it;
    return { ...it, title: it.title ?? tg.title, artist: it.artist ?? tg.artist, album: it.album ?? tg.album, cover: it.cover ?? tg.cover, chapters: it.chapters ?? tg.chapters };
  });
  const text = makeText(props);
  const fileName = (src: string): string => decodeURIComponent(src.split(/[?#]/)[0]!.split("/").pop() ?? "").replace(/\.[a-z0-9]+$/i, "");
  const title = computed(() => { const it = item(); return it?.title || (it?.src ? fileName(it.src) : "") || text("untitled"); });
  const artist = computed(() => item()?.artist ?? "");
  const cover = computed(() => (typeof props.cover === "string" ? props.cover : item()?.cover));

  // ---- sleep timer (march/av/playback, loaded when first set)
  const sleep = signal<SleepTimer | null>(null);
  const slept = signal(false);
  let cancelling = false;
  const setSleep = (m: number | "end" | null): void => {
    cancelling = true;
    untrack(sleep)?.dispose();
    cancelling = false;
    sleep.set(null);
    if (m == null || !isHandle(player)) return;
    void import("../../../av/playback.ts").then((pb) => runWithOwner(owner, () => {
      const s = pb.sleepTimer(player, m === "end" ? { endOfItem: true } : { minutes: m });
      sleep.set(s);
    }));
  };
  // the timer stopped the player (not cancelled): the audiobook rewinds a little on the next play
  effect(() => { const s = sleep(); if (s && !s.active() && !cancelling) untrack(() => { slept.set(true); sleep.set(null); }); });
  onCleanup(() => untrack(sleep)?.dispose());

  const hasNext = computed(() => !!q && (q.repeat() === "all" || q.order().indexOf(q.index()) < q.order().length - 1));
  const hasPrev = computed(() => !!q);
  const api: AudioPlayerApi = {
    player, queue: q, item, title, artist, cover,
    next: () => link?.next() ?? false,
    prev: () => link?.prev() ?? false,
  };
  const ctx: Ctx = {
    ...api, props, text, part: slotOf(() => api),
    has: (c) => hasControl(props.controls, c),
    still: () => motionOff(props),
    anim: (name: AudioPlayerAnimationName): AudioPlayerAnimation | null => {
      const own = props.animations?.[name];
      if (own === false || motionOff(props)) return null;
      return own ?? DEFAULT_ANIMATIONS[name];
    },
    hasNext, hasPrev, sleep, setSleep, sleepable: isHandle(player), slept, close, vars: signal<Record<string, string> | null>(null),
  };

  // ---- the root
  const root = h("div", {
    ...rest(props, OWN),
    role: "region",
    "aria-label": () => `${text("region")}: ${title()}`,
    "aria-roledescription": null,
    class: () => cx("m-ap", `m-ap-${variant()}`, variant() === "widget" && `m-ap-widget-${val(props.size) ?? "m"}`, val(props.theme) === "cover" && "m-ap-themed", ctx.still() && "is-still", player.playing() && "is-playing", val(props.class)),
    "data-m-color": props.color ?? null,
  },
  mediaEl,
  () => ctx.part(props.top, () => null),
  () => { const v = variant(); return untrack(() => (VARIANTS[v] ?? full)(ctx)); },
  () => ctx.part(props.footer, () => null)) as HTMLElement;

  // ---- cover colours (march/av/palette, loaded when theme="cover"), animated between tracks on the engine
  let shown: Record<string, string> | null = null;
  effect(() => {
    if (val(props.theme) !== "cover") return;
    const src = cover();
    untrack(() => {
      void Promise.all([import("../../../av/palette.ts"), import("../../../motion/engine/drivers.ts")]).then(async ([pal, drv]) => {
        const p = src ? await pal.coverPalette(src) : pal.FALLBACK_PALETTE;
        if (cover() !== src) return;
        const vars = pal.paletteVars(p);
        for (const k of Object.keys(vars)) drv.registerVar(k, "<color>", "transparent");
        if (shown && !ctx.still()) play(root, [shown, vars], { duration: 700, easing: "out" });
        setStyle(root, vars);
        root.classList.toggle("is-cover-dark", p.dark);
        shown = vars;
        ctx.vars.set(vars);
      });
    });
  });

  // ---- playback helpers by props (march/av/playback, loaded on demand)
  if (props.keys || props.session || props.resume) {
    void import("../../../av/playback.ts").then((pb) => runWithOwner(owner, () => {
      if (props.keys) pb.mediaKeys(player, { target: root, ...(typeof props.keys === "object" ? props.keys : {}) });
      if (props.session) pb.mediaSession(player, q);
      if (props.resume) pb.resumePosition(player, typeof props.resume === "object" ? props.resume : {});
    }));
  }

  // ---- events and the polite announcement of a new track
  let last: MediaItem | null | undefined;
  effect(() => {
    const it = item();
    untrack(() => {
      if (last !== undefined && it?.src !== last?.src) {
        announce(`${text("nowPlaying")}: ${title()}${artist() ? ` – ${artist()}` : ""}`, { politeness: "polite" });
        props.onTrackChange?.(it);
      }
      last = it;
    });
  });
  player.on("play", () => props.onPlay?.());
  player.on("pause", () => props.onPause?.());
  player.on("ended", () => props.onEnded?.());
  if (props.onTimeUpdate) player.on("timeupdate", () => props.onTimeUpdate?.(untrack(player.time)));
  batch(() => props.onReady?.(api));
  return root;
}

