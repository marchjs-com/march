// VideoPlayer (march/player): a video with the March controls. The bar is composed of the media controls (PlayButton,
// ±10 s, VolumeControl, TimeDisplay, Seekbar with chapters / ranges / marks / thumbnails, SpeedControl, a captions Menu,
// a settings Menu, picture-in-picture, full screen); CaptionOverlay draws the captions (native <track>s follow for
// picture-in-picture). The chrome fades away while it plays and nothing moves (`idleMs`), full screen takes the root (so
// captions, overlays and panels stay), and the gestures are the ones people know: double tap a side for ±10 s (a ripple
// and a "−10 s" bubble, more taps add up), swipe sideways to scrub, hold for 2×, tap shows the chrome (touch) or plays
// (mouse). Keys through march/av/playback mediaKeys (+ C for captions). Every region is a slot that takes a node or
// `(handle) => node` and parts inside find the handle with `usePlayer()` (march/av).
import "./video-player.css";
import { signal, computed, effect, untrack, onCleanup, provide } from "../../../core/reactive.ts";
import { h, insert } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { on } from "../../../core/util.ts";
import { val, cx, rest, clamp, isRtl, later, type MaybeFn, type ClassProp, type Handler } from "../../../ui/util.ts";
import { hasPart } from "../../../ui/parts.ts";
import { defineIcon } from "../../../icons/svg.ts";
import { glyph } from "../../../ui/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { swipeable } from "../../../behaviors/swipe/index.ts";
import { dismiss } from "../../../behaviors/dismiss/index.ts";
import { hotkeys } from "../../../managers/hotkey/index.ts";
import { mediaPlayer } from "../../../av/index.ts";
import { formatTime } from "../../../av/time.ts";
import { mediaKeys, mediaSession, resumePosition, type MediaKeysOptions, type ResumeOptions } from "../../../av/playback.ts";
import { playerContext } from "../../../av/context.ts";
import type { MediaItem, MediaPlayer, VideoAudioTrack, VideoHandle, VideoSource, VideoTextTrack } from "../../../av/types.ts";
import type { Chapter, Cue, Thumbnail } from "../../../captions/model.ts";
import { PlayButton } from "../play-button/index.ts";
import { Seekbar, type SeekMark, type SeekRange, type SeekThumb } from "../seekbar/index.ts";
import { TimeDisplay } from "../time-display/index.ts";
import { VolumeControl } from "../volume-control/index.ts";
import { SpeedControl } from "../speed-control/index.ts";
import { CaptionOverlay, type CaptionTrackRef } from "../caption-overlay/index.ts";
import { CaptionSettings } from "../caption-settings/index.ts";
import { loadCaptions } from "../../../captions/load.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Button, type ButtonHref } from "../../actions/button/index.ts";
import { Menu, type MenuItem } from "../../actions/menu/index.ts";
import { Spinner } from "../../feedback/spinner/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

export type { VideoHandle, VideoSource, VideoTextTrack, VideoAudioTrack } from "../../../av/types.ts";

/** A region of the player: a node, or `(handle) => node` (drawn inside the player, so `usePlayer()` works). @tr Oynatıcının bir bölgesi: düğüm ya da `(handle) => düğüm`. */
export type VideoSlot = unknown | ((handle: VideoHandle) => unknown);
/** A control of the bar. @tr Çubuğun bir denetimi. */
export type VideoControl = "play" | "skip" | "volume" | "time" | "seek" | "speed" | "captions" | "settings" | "pip" | "fullscreen";
/** A gesture on the picture. @tr Görüntü üzerindeki bir hareket. */
export type VideoGesture = "tap" | "doubleTap" | "swipe" | "hold";
/** A named animation: `(el, { on, dir })`; `on` false plays it out. @tr Adlı bir animasyon: `(el, { on, dir })`. */
export type VideoAnimation = (el: HTMLElement, opts: { on: boolean; dir?: -1 | 1 | undefined }) => unknown;
/** The named animations (each replaceable or `false`). @tr Adlı animasyonlar (her biri değiştirilebilir ya da `false`). */
export interface VideoAnimations {
  /** The chrome fading in / out. @tr Denetimlerin belirmesi / kaybolması. */
  chrome?: VideoAnimation | false | undefined;
  /** The circle of a double tap. @tr Çift dokunuşun halkası. */
  ripple?: VideoAnimation | false | undefined;
  /** The "−10 s" bubble. @tr "−10 sn" balonu. */
  bubble?: VideoAnimation | false | undefined;
  /** The "2×" and scrub pills. @tr "2×" ve sarma hapları. */
  pill?: VideoAnimation | false | undefined;
}
/** Own texts. `{0}` stands for the number. @tr Kendi metinleriniz; `{0}` sayının yeridir. */
export interface VideoPlayerLabels {
  region?: string | undefined; controls?: string | undefined; back?: string | undefined; forward?: string | undefined;
  rewound?: string | undefined; forwarded?: string | undefined; captions?: string | undefined; captionsOff?: string | undefined;
  captionStyle?: string | undefined; settings?: string | undefined; quality?: string | undefined; audio?: string | undefined;
  loop?: string | undefined; pip?: string | undefined; fullscreen?: string | undefined; exitFullscreen?: string | undefined;
  close?: string | undefined; loading?: string | undefined; hls?: string | undefined; dash?: string | undefined; embed?: string | undefined;
}

export interface VideoPlayerProps {
  /** The video URL (a YouTube / Vimeo link shows the safe embed instead). @tr Video adresi (YouTube / Vimeo bağlantısı güvenli gömmeyi gösterir). */
  src?: MaybeFn<string | undefined>;
  /** The same video in several qualities `{ src, type?, height?, label? }`; the first one the browser plays starts. @tr Aynı videonun kaliteleri; tarayıcının oynatabildiği ilki başlar. */
  sources?: MaybeFn<readonly VideoSource[] | undefined>;
  /** A whole item (title, cover, chapters, tracks, thumbnails) instead of `src`. @tr `src` yerine bütün bir öğe (başlık, kapak, bölümler, parçalar, küçük resimler). */
  item?: MediaItem | undefined;
  /** An existing controller (march/av) to play through; the player does not dispose it. @tr Kullanılacak var olan denetleyici (march/av); oynatıcı onu kapatmaz. */
  player?: MediaPlayer | undefined;
  /** Picture before it plays (default: the item's cover). @tr Oynamadan önceki görsel (varsayılan: öğenin kapağı). */
  poster?: MaybeFn<string | undefined>;
  /** The video's title: the region's name, the default `top`, the lock screen. @tr Videonun başlığı: bölgenin adı, varsayılan `top`, kilit ekranı. */
  title?: MaybeFn<string | undefined>;
  /** Caption languages `{ lang, label?, src | track, default? }` (CaptionOverlay); default: the item's tracks. @tr Altyazı dilleri; varsayılan öğenin parçaları. */
  tracks?: MaybeFn<readonly CaptionTrackRef[] | undefined>;
  /** The caption language shown (`bind:lang`); null: off; default the `default` track, else off. @tr Gösterilen altyazı dili; null: kapalı. */
  lang?: MaybeFn<string | null | undefined>;
  /** Called with the new caption language. @tr Yeni altyazı diliyle çağrılır. */
  onLangChange?: Handler<[lang: string | null]> | undefined;
  /** Chapters, or a WebVTT chapters file URL. @tr Bölümler ya da WebVTT bölüm dosyası adresi. */
  chapters?: readonly Chapter[] | string | undefined;
  /** Seekbar preview tiles: a WebVTT thumbnails file URL (sprite `#xywh=`), the tiles, or false. @tr Seekbar önizleme kareleri: WebVTT küçük resim dosyası adresi, kareler ya da false. */
  thumbnails?: readonly Thumbnail[] | string | false | undefined;
  /** Highlighted spans on the Seekbar (intro, recap, credits). @tr Seekbar'da vurgulanan aralıklar. */
  ranges?: MaybeFn<readonly SeekRange[] | undefined>;
  /** Bookmarks / timestamped comments on the Seekbar. @tr Seekbar'da yer imleri / zamanlı yorumlar. */
  marks?: MaybeFn<readonly SeekMark[] | undefined>;
  /** Box shape: "16 / 9", 1.5, or "auto" (the video's own, default). @tr Kutu oranı: "16 / 9", 1.5 ya da "auto" (videonun kendi oranı, varsayılan). */
  aspect?: MaybeFn<string | number | undefined>;
  /** How the picture fills the box: "contain" (default) or "cover". @tr Görüntü kutuyu nasıl doldurur: "contain" (varsayılan) ya da "cover". */
  fit?: MaybeFn<"contain" | "cover" | undefined>;
  /** Start playing (browsers allow it muted). @tr Oynatmaya başla (tarayıcılar sessizken izin verir). */
  autoplay?: boolean | undefined;
  /** Start muted. @tr Sessiz başla. */
  muted?: boolean | undefined;
  /** Play again from the start at the end (also in the settings menu). @tr Sonunda baştan çal (ayarlar menüsünde de). */
  loop?: MaybeFn<boolean | undefined>;
  /** The <video> preload hint (default "metadata"). @tr <video> ön yükleme ipucu (varsayılan "metadata"). */
  preload?: "none" | "metadata" | "auto" | undefined;
  /** The <video> crossorigin attribute (for caption tracks on another origin). @tr <video> crossorigin özniteliği. */
  crossOrigin?: "anonymous" | "use-credentials" | undefined;
  /** The control bar: false drops it (gestures, keys and slots stay). @tr Denetim çubuğu: false kaldırır (hareketler, tuşlar ve yuvalar kalır). */
  chrome?: MaybeFn<boolean | undefined>;
  /** Which controls the bar shows: true (all, default), false, or a list of names. @tr Çubuğun gösterdiği denetimler: true (hepsi), false ya da ad listesi. */
  controls?: MaybeFn<boolean | readonly VideoControl[] | undefined>;
  /** Ms without movement before the chrome hides while playing (default 2500; 0: never hides). @tr Oynarken denetimlerin gizlenmesinden önceki hareketsiz ms (varsayılan 2500; 0: hiç gizlenmez). */
  idleMs?: number | undefined;
  /** Seconds the ±buttons, J / L and a double tap jump (default 10). @tr ± düğmelerinin, J / L'nin ve çift dokunuşun atladığı saniye (varsayılan 10). */
  skip?: number | undefined;
  /** Gestures on the picture: true (all, default), false, or a list. @tr Görüntü üzerindeki hareketler: true (hepsi), false ya da liste. */
  gestures?: MaybeFn<boolean | readonly VideoGesture[] | undefined>;
  /** Rate while holding (default 2). @tr Basılı tutarken hız (varsayılan 2). */
  holdRate?: number | undefined;
  /** Seconds a full-width swipe moves (default: the length, at most 120). @tr Tam genişlikte kaydırmanın taşıdığı saniye (varsayılan: süre, en çok 120). */
  swipeRange?: number | undefined;
  /** Player keys while focus is inside (mediaKeys options, `captions` key, default "c"); false: none. @tr Odak içerideyken oynatıcı tuşları; false: yok. */
  keys?: boolean | (MediaKeysOptions & { captions?: string | false | undefined }) | undefined;
  /** Lock screen / headset buttons (Media Session, default true). @tr Kilit ekranı / kulaklık düğmeleri (varsayılan true). */
  mediaSession?: boolean | undefined;
  /** Start where it was left (resumePosition; true or its options). @tr Kalınan yerden başla. */
  resume?: boolean | ResumeOptions | undefined;
  /** Top bar (hides with the chrome); default the title; false: none. @tr Üst çubuk (denetimlerle gizlenir); varsayılan başlık; false: yok. */
  top?: VideoSlot;
  /** A layer above the picture, below the chrome; stays when idle (children with class `m-vp-hide-idle` hide). @tr Görüntünün üstünde, denetimlerin altında katman; boştayken kalır. */
  overlay?: VideoSlot;
  /** The middle: replaces the big play button; false: none. @tr Orta: büyük oynat düğmesinin yerine; false: yok. */
  center?: VideoSlot;
  /** At the end of the left group of the bar. @tr Çubuğun sol grubunun sonunda. */
  controlsStart?: VideoSlot;
  /** At the start of the right group of the bar. @tr Çubuğun sağ grubunun başında. */
  controlsEnd?: VideoSlot;
  /** A download / offline button (e.g. OfflineButton) in the right group. @tr Sağ grupta indirme / çevrimdışı düğmesi. */
  download?: VideoSlot;
  /** A side panel (a bottom sheet on narrow players); stays in full screen. @tr Yan panel (dar oynatıcıda alt sayfa); tam ekranda kalır. */
  panel?: VideoSlot;
  /** Shown when the video ended (up next, replay…). @tr Video bitince gösterilir. */
  end?: VideoSlot;
  /** The buffering indicator: true (Spinner, default), false or your node. @tr Tampon göstergesi: true (Spinner), false ya da düğümünüz. */
  spinner?: unknown;
  /** Ms of waiting before the spinner shows (default 300). @tr Göstergeden önce beklenen ms (varsayılan 300). */
  spinnerDelay?: number | undefined;
  /** Named animations to replace or turn off. @tr Değiştirilecek ya da kapatılacak adlı animasyonlar. */
  animations?: VideoAnimations | undefined;
  /** false (or reduced motion): no fades, ripples or pops. @tr false (ya da azaltılmış hareket): solma, halka, belirme yok. */
  motion?: MaybeFn<boolean | undefined>;
  /** Own texts. @tr Kendi metinleriniz. */
  labels?: VideoPlayerLabels | undefined;
  /** Called once with the handle. @tr Denetleyiciyle bir kez çağrılır. */
  onReady?: Handler<[handle: VideoHandle]> | undefined;
  /** The time (every frame while playing). @tr Zaman (oynarken her karede). */
  onTimeUpdate?: Handler<[seconds: number]> | undefined;
  /** The video played to its end. @tr Video sonuna kadar oynadı. */
  onEnded?: Handler<[]> | undefined;
  /** The chapter under the time changed. @tr Zamanın altındaki bölüm değişti. */
  onChapter?: Handler<[chapter: Chapter | null]> | undefined;
  /** The cues showing changed. @tr Gösterilen altyazılar değişti. */
  onCue?: Handler<[cues: Cue[]]> | undefined;
  /** The chrome showed (true) or hid (false). @tr Denetimler göründü ya da gizlendi. */
  onControlsVisibleChange?: Handler<[visible: boolean]> | undefined;
  /** Full screen turned on (true) or off (false). @tr Tam ekran açıldı (true) ya da kapandı (false). */
  onFullscreenChange?: Handler<[on: boolean]> | undefined;
  /** Picture-in-picture turned on (true) or off (false). @tr Resim içinde resim açıldı (true) ya da kapandı (false). */
  onPipChange?: Handler<[on: boolean]> | undefined;
  /** A playback or stream error (its text). @tr Oynatma ya da yayın hatası (metni). */
  onError?: Handler<[message: string]> | undefined;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
  [attr: string]: unknown;
}

const OWN = ["src", "sources", "item", "player", "poster", "title", "tracks", "lang", "setLang", "onLangChange", "chapters", "thumbnails", "ranges", "marks", "aspect", "fit",
  "autoplay", "muted", "loop", "preload", "crossOrigin", "chrome", "controls", "idleMs", "skip", "gestures", "holdRate", "swipeRange", "keys", "mediaSession", "resume",
  "top", "overlay", "center", "controlsStart", "controlsEnd", "download", "panel", "end", "spinner", "spinnerDelay", "animations", "motion", "labels",
  "onReady", "onTimeUpdate", "onEnded", "onChapter", "onCue", "onControlsVisibleChange", "onFullscreenChange", "onPipChange", "onError", "class"];

// the bar's own glyphs (24 grid, drawn with the text color)
const backIcon = /* @__PURE__ */ defineIcon("vp-back", ["M4 12a8 8 0 1 0 2.4-5.7L4 8.6", "M4 4v4.6h4.6", "M10.2 10v5", "M13.3 10h2.4v5h-2.4z"]);
const forwardIcon = /* @__PURE__ */ defineIcon("vp-forward", ["M20 12a8 8 0 1 1-2.4-5.7L20 8.6", "M20 4v4.6h-4.6", "M8.7 10v5", "M11.8 10h2.4v5h-2.4z"]);
const ccIcon = /* @__PURE__ */ defineIcon("vp-cc", ["b:3,5,18,14,3", "M10.5 10.2a2.2 2.2 0 1 0 0 3.6", "M16.5 10.2a2.2 2.2 0 1 0 0 3.6"]);
const pipIcon = /* @__PURE__ */ defineIcon("vp-pip", ["M21 11V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h5", "b:13,14,8,6,1.5"]);
const fullIcon = /* @__PURE__ */ defineIcon("vp-full", ["M4 9V5a1 1 0 0 1 1-1h4", "M15 4h4a1 1 0 0 1 1 1v4", "M20 15v4a1 1 0 0 1-1 1h-4", "M9 20H5a1 1 0 0 1-1-1v-4"]);
const exitIcon = /* @__PURE__ */ defineIcon("vp-exit", ["M9 4v4a1 1 0 0 1-1 1H4", "M20 9h-4a1 1 0 0 1-1-1V4", "M15 20v-4a1 1 0 0 1 1-1h4", "M4 15h4a1 1 0 0 1 1 1v4"]);
const gearIcon = /* @__PURE__ */ defineIcon("vp-gear", ["M12 2.8l1.6 2.3 2.8-.4.9 2.7 2.6 1.2-.6 2.7 1.9 2.1-1.9 2.1.6 2.7-2.6 1.2-.9 2.7-2.8-.4L12 21.2l-1.6-2.3-2.8.4-.9-2.7-2.6-1.2.6-2.7L2.8 12l1.9-2.1-.6-2.7 2.6-1.2.9-2.7 2.8.4z", "o:12,12,3"]);
const closeIcon = /* @__PURE__ */ defineIcon("vp-close", ["M18 6 6 18", "M6 6l12 12"]);
const fastIcon = /* @__PURE__ */ defineIcon("vp-fast", ["M3 6l8 6-8 6z", "M12 6l8 6-8 6z"], true);

const EMBED = /^https?:\/\/([a-z0-9-]+\.)*(youtube\.com|youtu\.be|youtube-nocookie\.com|vimeo\.com)\//i;
// the safe embed is another module (march/media-lib/embed's SafeEmbed): loaded only when a link needs it
const SAFE_EMBED = "../safe-embed/index.ts";
const fill = (s: string, n: number | string): string => s.replace("{0}", String(n));
const streamOf = (src: string, type?: string): "hls" | "dash" | null =>
  /\.m3u8(\?|#|$)/i.test(src) || /mpegurl/i.test(type ?? "") ? "hls" : /\.mpd(\?|#|$)/i.test(src) || /dash/i.test(type ?? "") ? "dash" : null;
const MIME = { hls: "application/vnd.apple.mpegurl", dash: "application/dash+xml" } as const;
const tileAt = (list: readonly Thumbnail[], sec: number): SeekThumb | null => {
  const x = list.find((th) => sec >= th.start && sec < th.end) ?? (list.length && sec >= list[list.length - 1]!.end ? list[list.length - 1]! : null);
  return x ? (x.w ? { url: x.url, x: x.x, y: x.y, w: x.w, h: x.h } : x.url) : null;
};
const absolute = (url: string, base: string): string => { try { return new URL(url, new URL(base, globalThis.location?.href ?? "http://localhost/")).href; } catch { return url; } };
const DOUBLE_MS = 300;

/**
 * `<VideoPlayer src="/clip.webm" poster="/clip.jpg" tracks={[{ lang: "tr", label: "Türkçe", src: "/clip.tr.vtt", default: true }]} />`,
 * `<VideoPlayer sources={[{ src: "/a-1080.webm", height: 1080 }, { src: "/a-480.webm", height: 480 }]} chapters="/a.chapters.vtt" thumbnails="/a.thumbs.vtt" />`,
 * `<VideoPlayer src={src} overlay={(p) => <SkipIntro player={p} />} panel={<Episodes />} onReady={(p) => …} />`.
 */
export function VideoPlayer(props: VideoPlayerProps): Element {
  const L = props.labels ?? {};
  const skipBy = props.skip ?? 10;
  const anims = props.animations ?? {};
  const doc = globalThis.document as Document & { webkitFullscreenElement?: Element | null; webkitFullscreenEnabled?: boolean; webkitExitFullscreen?: () => void; pictureInPictureEnabled?: boolean; pictureInPictureElement?: Element | null; exitPictureInPicture?: () => Promise<void> };

  // ── the element and the controller ──────────────────────────────────────────────────────────────────────────────
  const video = h("video", {
    class: "m-vp-video", playsinline: "", "webkit-playsinline": "", preload: props.preload ?? "metadata", crossorigin: props.crossOrigin ?? null,
    poster: () => val(props.poster) ?? props.item?.cover ?? null, loop: () => (looping() ? "" : null),
  }) as HTMLVideoElement & { webkitEnterFullscreen?: () => void; requestPictureInPicture?: () => Promise<unknown>; audioTracks?: ArrayLike<{ id: string; language: string; label: string; enabled: boolean }> };
  const player: MediaPlayer = props.player ?? mediaPlayer(null, { muted: props.muted, autoplay: props.autoplay });
  const looping = signal(!!untrack(() => val(props.loop)));
  effect(() => { const l = val(props.loop); if (l !== undefined) looping.set(!!l); });

  const sourceList = computed((): readonly VideoSource[] => val(props.sources) ?? []);
  const playable = (s: VideoSource): boolean => !s.type || typeof video.canPlayType !== "function" || video.canPlayType(s.type) !== "";
  const source = signal(Math.max(0, untrack(sourceList).findIndex(playable)));
  const srcNow = computed((): string | undefined => sourceList()[source()]?.src ?? val(props.src) ?? props.item?.src);
  const embed = computed(() => { const s = srcNow(); return s && EMBED.test(s) ? s : null; });
  const streamError = signal<string | null>(null);

  // chapters / thumbnails from WebVTT files
  const loadedChapters = signal<Chapter[] | null>(null);
  const loadedThumbs = signal<Thumbnail[] | null>(null);
  if (typeof props.chapters === "string") { const url = props.chapters; loadCaptions(url).then((tk) => loadedChapters.set(tk.chapters ?? tk.cues.map((c) => ({ start: c.start, end: c.end, title: c.text }))), () => {}); }
  if (typeof props.thumbnails === "string") { const url = props.thumbnails; loadCaptions(url).then((tk) => loadedThumbs.set((tk.thumbnails ?? []).map((th) => ({ ...th, url: absolute(th.url, url) }))), () => {}); }
  const chapterList = (): readonly Chapter[] => (Array.isArray(props.chapters) ? props.chapters : loadedChapters()) ?? player.chapters();
  const thumbList = (): readonly Thumbnail[] => (Array.isArray(props.thumbnails) ? props.thumbnails : loadedThumbs()) ?? player.item()?.thumbnails ?? [];

  // the item: what the props say, loaded when it changes (an own `player` without src / item is left alone)
  const itemNow = computed((): MediaItem | null => {
    const s = srcNow();
    if (!s || embed()) return null;
    const base = props.item;
    return {
      ...(base ?? {}), src: s, id: base?.id ?? val(props.src) ?? base?.src ?? sourceList()[0]?.src ?? s,
      title: val(props.title) ?? base?.title, cover: val(props.poster) ?? base?.cover,
      chapters: Array.isArray(props.chapters) ? [...props.chapters] : base?.chapters,
      thumbnails: Array.isArray(props.thumbnails) ? [...props.thumbnails] : base?.thumbnails,
    };
  });
  effect(() => {
    const it = itemNow();
    if (!it) return;
    const kind = streamOf(it.src, sourceList()[source()]?.type);
    if (kind && (typeof video.canPlayType !== "function" || video.canPlayType(MIME[kind]) === "")) {
      streamError.set(kind === "hls" ? L.hls ?? t`This stream needs native HLS support` : L.dash ?? t`This stream needs native DASH support`);
      return;
    }
    streamError.set(null);
    untrack(() => { const cur = player.item(); if (!cur || cur.src !== it.src || cur.id !== it.id) player.load(it); });
  });
  player.attach(video);
  onCleanup(() => { if (untrack(player.element) === video) player.attach(null); });

  // ── state ─────────────────────────────────────────────────────────────────────────────────────────────────────────
  const active = signal(true); // chrome shown
  const fs = signal(false), inPip = signal(false);
  const sheet = signal<"captions" | null>(null);
  const touch = signal(false);
  const spin = signal(false);
  const boosted = signal(false);
  const scrub = signal<{ at: number; delta: number } | null>(null);
  const natural = signal<string | null>(null);
  const error = computed(() => streamError() ?? player.error());

  // captions: the languages and the one shown (undefined = automatic: the `default` track, else off)
  const refs = computed((): readonly CaptionTrackRef[] => val(props.tracks) ?? ((player.item()?.tracks ?? []).filter((x) => !x.kind || x.kind === "captions" || x.kind === "subtitles") as CaptionTrackRef[]));
  const chosen = signal<string | null | undefined>(untrack(() => val(props.lang)));
  effect(() => { const l = val(props.lang); if (l !== undefined) chosen.set(l); });
  const lang = computed((): string | null => { const c = chosen(); return c !== undefined ? c : refs().find((r) => r.default)?.lang ?? null; });
  let lastLang: string | null = null;
  const setLang = (l: string | null): void => {
    if (l === untrack(lang)) return;
    if (untrack(lang)) lastLang = untrack(lang);
    chosen.set(l);
    (props.setLang as ((v: string | null) => void) | undefined)?.(l);
    props.onLangChange?.(l);
  };
  const toggleCaptions = (): void => {
    const rs = untrack(refs);
    if (!rs.length) return;
    setLang(untrack(lang) ? null : lastLang ?? rs.find((r) => r.default)?.lang ?? rs[0]!.lang);
  };

  // ── full screen and picture-in-picture ────────────────────────────────────────────────────────────────────────
  let root!: HTMLElement;
  const fsSupported = !!(doc?.fullscreenEnabled || doc?.webkitFullscreenEnabled || typeof video.webkitEnterFullscreen === "function");
  const pipSupported = !!doc?.pictureInPictureEnabled && typeof video.requestPictureInPicture === "function";
  const fsElement = (): Element | null => doc?.fullscreenElement ?? doc?.webkitFullscreenElement ?? null;
  const enterFullscreen = async (): Promise<void> => {
    const r = root as HTMLElement & { webkitRequestFullscreen?: () => void };
    try {
      if (r.requestFullscreen) await r.requestFullscreen();
      else if (r.webkitRequestFullscreen) r.webkitRequestFullscreen();
      else video.webkitEnterFullscreen?.(); // iOS: the video alone
    } catch { /* refused (not from a user gesture) */ }
  };
  const exitFullscreen = async (): Promise<void> => {
    if (fsElement() !== root) return;
    try { if (doc.exitFullscreen) await doc.exitFullscreen(); else doc.webkitExitFullscreen?.(); } catch { /* already out */ }
  };
  const toggleFullscreen = (): Promise<void> => (untrack(fs) ? exitFullscreen() : enterFullscreen());
  const syncFs = (): void => { const on_ = fsElement() === root; if (on_ !== untrack(fs)) { fs.set(on_); props.onFullscreenChange?.(on_); } };
  on(doc, "fullscreenchange", syncFs);
  on(doc, "webkitfullscreenchange", syncFs);
  const pip = async (want?: boolean): Promise<void> => {
    const now = doc?.pictureInPictureElement === video;
    const go = want ?? !now;
    try { if (go && !now) await video.requestPictureInPicture?.(); else if (!go && now) await doc.exitPictureInPicture?.(); } catch { /* refused */ }
  };
  const setPip = (v: boolean) => (): void => { inPip.set(v); props.onPipChange?.(v); };
  on(video, "enterpictureinpicture", setPip(true));
  on(video, "leavepictureinpicture", setPip(false));
  on(video, "loadedmetadata", () => { if (video.videoWidth && video.videoHeight) natural.set(`${video.videoWidth} / ${video.videoHeight}`); });
  // native tracks for picture-in-picture (our overlay draws the captions everywhere else)
  insert(video, () => refs().filter((r) => r.src).map((r) => h("track", { kind: r.kind === "captions" ? "captions" : "subtitles", src: r.src, srclang: r.lang, label: r.label ?? r.lang })));
  // native tracks: hidden while our overlay draws; the chosen one shows in picture-in-picture (our overlay cannot go there)
  effect(() => {
    const l = lang(), p = inPip();
    refs();
    queueMicrotask(() => {
      const list = video.textTracks;
      if (!list) return;
      for (let i = 0; i < list.length; i++) { const tk = list[i]!; tk.mode = tk.language === l ? (p ? "showing" : "hidden") : "disabled"; }
    });
  });

  // ── the handle (a MediaPlayer whose prototype is the player) ──────────────────────────────────────────────────────
  const audioList = (): VideoAudioTrack[] => Array.from(video.audioTracks ?? []).map((a, i) => ({ id: a.id || String(i), lang: a.language, label: a.label || a.language || `#${i + 1}`, enabled: a.enabled }));
  const handle = Object.create(player) as VideoHandle;
  Object.defineProperty(handle, "root", { get: () => root, enumerable: true });
  Object.assign(handle, {
    video, fullscreen: fs, idle: computed(() => !active()), pictureInPicture: inPip, textTrack: lang, source,
    enterFullscreen, exitFullscreen, toggleFullscreen, pip, wake: () => wake(),
    textTracks: (): VideoTextTrack[] => untrack(refs).map((r) => ({ id: r.lang, lang: r.lang, label: r.label ?? r.lang, kind: r.kind })),
    setTextTrack: (id: string | null) => setLang(id),
    audioTracks: audioList,
    setAudioTrack: (id: string) => { const at = video.audioTracks; if (at) Array.from(at).forEach((a, i) => { a.enabled = (a.id || String(i)) === id; }); },
    sources: (): VideoSource[] => [...untrack(sourceList)],
    setSource: (i: number, o: { keepTime?: boolean | undefined } = {}) => {
      const list = untrack(sourceList);
      if (!list[i] || i === untrack(source)) return;
      const at = untrack(player.time), was = untrack(player.playing);
      if (o.keepTime !== false) {
        const off = player.on("loadedmetadata", () => { off(); player.seek(at); if (was) void player.play(); });
      }
      source.set(i);
    },
  });
  provide(playerContext, handle);
  const fillSlot = (s: unknown): unknown => (typeof s === "function" ? (s as (x: VideoHandle) => unknown)(handle) : s ?? null);
  const motionOff = (): boolean => still(props.motion);
  const run = (name: keyof VideoAnimations, el: HTMLElement | null, def: VideoAnimation, o: { on: boolean; dir?: -1 | 1 }): void => {
    const a = anims[name];
    if (!el || a === false || motionOff()) return;
    (a ?? def)(el, o);
  };

  // ── idle chrome ───────────────────────────────────────────────────────────────────────────────────────────────────
  const idleMs = props.idleMs ?? 2500;
  let idleTimer: ReturnType<typeof setTimeout> | undefined, overBar = false, keyboard = false;
  const busy = (): boolean => !!root.querySelector('[aria-expanded="true"], .m-seek.is-dragging') || untrack(sheet) != null || overBar || untrack(scrub) != null
    || (keyboard && !!chromeEls.some((el) => el.contains(doc.activeElement)));
  const sleep = (): void => {
    clearTimeout(idleTimer);
    if (!idleMs || !untrack(player.playing)) return;
    idleTimer = later(() => { if (busy()) sleep(); else active.set(false); }, idleMs);
  };
  const wake = (): void => { active.set(true); sleep(); };
  onCleanup(() => clearTimeout(idleTimer));
  effect(() => { if (player.playing()) untrack(sleep); else { clearTimeout(idleTimer); active.set(true); } });
  let firstChrome = true;
  effect(() => {
    const shown = active();
    if (firstChrome) { firstChrome = false; return; }
    untrack(() => {
      for (const el of chromeEls) run("chrome", el, fadeChrome, { on: shown });
      props.onControlsVisibleChange?.(shown);
    });
  });

  // ── buffering, events ─────────────────────────────────────────────────────────────────────────────────────────────
  effect(() => {
    if (player.waiting() && player.playing()) { const id = later(() => spin.set(true), props.spinnerDelay ?? 300); onCleanup(() => clearTimeout(id)); }
    else spin.set(false);
  });
  if (props.onTimeUpdate) effect(() => { const s = player.time(); untrack(() => props.onTimeUpdate?.(s)); });
  if (props.onEnded) player.on("ended", () => props.onEnded?.());
  if (props.onChapter) {
    const now = computed(() => { const s = player.time(); const list = chapterList(); let c: Chapter | null = null; for (const x of list) if (s >= x.start && (x.end == null || s < x.end)) c = x; return c; });
    effect(() => { const c = now(); untrack(() => props.onChapter?.(c)); });
  }
  effect(() => { const e = error(); if (e) untrack(() => props.onError?.(e)); });
  if (props.mediaSession !== false) mediaSession(player);
  if (props.resume) resumePosition(player, typeof props.resume === "object" ? props.resume : {});

  // ── gestures: tap, double tap ±skip (ripple), swipe to scrub, hold for 2× ─────────────────────────────────────────
  const gest = (g: VideoGesture): boolean => hasPart(props.gestures, g);
  const ripple = (dir: -1 | 1): { el: HTMLElement; ring: HTMLElement; text: HTMLElement } => {
    const ring = h("span", { class: "m-vp-ring" }) as HTMLElement;
    const text = h("span", { class: "m-vp-bubble-text" }) as HTMLElement;
    const el = h("div", { class: cx("m-vp-ripple", dir < 0 ? "is-back" : "is-forward"), "aria-hidden": "true" }, ring,
      h("span", { class: "m-vp-bubble" }, glyph(dir < 0 ? backIcon : forwardIcon), text)) as HTMLElement;
    return { el, ring, text };
  };
  const ripples = { [-1]: ripple(-1), [1]: ripple(1) } as Record<-1 | 1, ReturnType<typeof ripple>>;
  let streak = 0, streakDir: -1 | 0 | 1 = 0, lastTap = 0, lastDir: -1 | 0 | 1 = 0, chromeBefore = true, rippleTimer: ReturnType<typeof setTimeout> | undefined;
  const showRipple = (dir: -1 | 1, total: number): void => {
    const r = ripples[dir];
    ripples[(dir === 1 ? -1 : 1) as -1 | 1].el.classList.remove("is-on");
    r.text.textContent = fill(dir < 0 ? L.rewound ?? t`−${total} s` : L.forwarded ?? t`+${total} s`, total);
    r.el.classList.add("is-on");
    run("ripple", r.ring, rippleRing, { on: true, dir });
    if (streak === 1) run("bubble", r.el.querySelector(".m-vp-bubble"), popIn, { on: true, dir });
    clearTimeout(rippleTimer);
    rippleTimer = later(() => { r.el.classList.remove("is-on"); streak = 0; }, 700);
  };
  const tap = (e: PointerEvent): void => {
    const now = Date.now(), mouse = e.pointerType === "mouse" || !e.pointerType;
    touch.set(!mouse);
    const r = surface.getBoundingClientRect(), x = r.width ? (e.clientX - r.left) / r.width : 0.5;
    let dir: -1 | 0 | 1 = x < 0.35 ? -1 : x > 0.65 ? 1 : 0;
    if (isRtl(root)) dir = (-dir) as -1 | 0 | 1;
    const quick = now - lastTap < DOUBLE_MS || (streak > 0 && now - lastTap < 700);
    if (quick && dir !== 0 && gest("doubleTap") && (streak > 0 ? dir === streakDir : dir === lastDir)) {
      if (streak === 0) { if (mouse) { if (gest("tap")) void player.toggle(); } else active.set(chromeBefore); } // undo the first tap
      streak++; streakDir = dir;
      player.skip(dir * skipBy);
      showRipple(dir, streak * skipBy);
    } else if (quick && mouse && dir === 0 && streak === 0 && lastDir === 0) {
      if (gest("tap")) void player.toggle(); // undo the first click: a double click is full screen
      void toggleFullscreen();
      lastTap = 0;
      return;
    } else if (gest("tap")) {
      streak = 0;
      chromeBefore = untrack(active);
      if (mouse) { void player.toggle(); wake(); }
      else if (untrack(active) && untrack(player.playing)) { clearTimeout(idleTimer); active.set(false); }
      else wake();
    }
    lastTap = now; lastDir = dir;
  };
  let base = 0, prevRate = 1;
  const surface = h("div", {
    class: "m-vp-surface", "aria-hidden": "true",
    onPointerDown: () => { if (!root.contains(doc.activeElement)) root.focus({ preventScroll: true }); keyboard = false; },
  }) as HTMLElement;
  swipeable(surface, {
    axis: "x", holdMs: 450,
    disabled: () => !!untrack(error),
    accept: () => gest("swipe") && untrack(player.duration) > 0 && !untrack(player.live),
    onStart: () => { base = untrack(player.time); scrub.set({ at: base, delta: 0 }); active.set(true); clearTimeout(idleTimer); },
    onMove: (p) => {
      const w = surface.getBoundingClientRect().width || 1, d = untrack(player.duration);
      const at = clamp(base + (p.di / w) * (props.swipeRange ?? Math.min(d, 120)), 0, d);
      scrub.set({ at, delta: at - base });
    },
    onEnd: (_p, cancelled) => { const s = untrack(scrub); scrub.set(null); if (s && !cancelled) player.seek(s.at); sleep(); },
    onTap: tap,
    onHold: () => {
      if (!gest("hold") || !untrack(player.playing)) return;
      prevRate = untrack(player.rate);
      player.setRate(props.holdRate ?? 2);
      boosted.set(true);
    },
    onRelease: () => { if (untrack(boosted)) { player.setRate(prevRate); boosted.set(false); } },
  });

  // ── the bar ───────────────────────────────────────────────────────────────────────────────────────────────────────
  const show = (c: VideoControl): boolean => hasPart(props.controls, c);
  const btn = (cls: string, ic: () => unknown, label: () => string, onClick: () => void, extra: Record<string, unknown> = {}): unknown =>
    h(IconButton, { class: cx("m-vp-btn", cls), icon: ic, label, size: "sm", inverse: true, onClick, ...extra });
  const captionItems = (): MenuItem[] => [
    { label: () => L.captionsOff ?? t`Off`, checked: () => lang() === null, radio: true, onSelect: () => setLang(null) },
    ...refs().map((r): MenuItem => ({ label: r.label ?? r.lang, checked: () => lang() === r.lang, radio: true, onSelect: () => setLang(r.lang) })),
    "-", { label: () => L.captionStyle ?? t`Caption style`, onSelect: () => sheet.set("captions") },
  ];
  const sourceName = (s: VideoSource, i: number): string => s.label ?? (s.height ? `${s.height}p` : s.type ?? `#${i + 1}`);
  const settingItems = (): MenuItem[] => {
    const out: MenuItem[] = [];
    const ss = sourceList();
    if (ss.length > 1) ss.forEach((s, i) => out.push({ label: sourceName(s, i), sub: i === 0 ? L.quality ?? t`Quality` : undefined, checked: () => source() === i, radio: true, onSelect: () => handle.setSource(i) }));
    const au = audioList();
    if (au.length > 1) { if (out.length) out.push("-"); au.forEach((a, i) => out.push({ label: a.label, sub: i === 0 ? L.audio ?? t`Audio` : undefined, checked: () => audioList()[i]?.enabled ?? false, radio: true, onSelect: () => handle.setAudioTrack(a.id) })); }
    if (out.length) out.push("-");
    out.push({ label: () => L.loop ?? t`Loop`, checked: () => looping(), onSelect: () => looping.set(!untrack(looping)) });
    if (refs().length) out.push({ label: () => L.captionStyle ?? t`Caption style`, onSelect: () => sheet.set("captions") });
    return out;
  };
  const chapterThumb = (sec: number): SeekThumb | null => {
    const tile = tileAt(thumbList(), sec);
    if (tile) return tile;
    let img: string | null = null;
    for (const c of chapterList()) if (sec >= c.start) img = c.image ?? null;
    return img;
  };
  const bar = (): unknown => (val(props.chrome) === false || !hasPart(props.controls) ? null : h("div", {
    class: "m-vp-bar m-vp-chrome", role: "group", "aria-label": () => L.controls ?? t`Player controls`,
    onPointerEnter: (e: PointerEvent) => { if (e.pointerType === "mouse") overBar = true; },
    onPointerLeave: () => { overBar = false; },
  },
  show("seek") && h(Seekbar, {
    player, size: "sm", class: "m-vp-seek", chapters: () => chapterList(), ranges: () => val(props.ranges), marks: () => val(props.marks),
    thumbnail: props.thumbnails === false ? false : chapterThumb, motion: props.motion, onSeekStart: wake, onSeekEnd: wake,
  }),
  h("div", { class: "m-vp-row" },
    h("div", { class: "m-vp-group" },
      show("play") && h(PlayButton, { player, variant: "ghost", size: "sm", class: "m-vp-play", motion: () => (motionOff() ? false : undefined) }),
      show("skip") && [
        btn("m-vp-back", () => glyph(backIcon), () => fill(L.back ?? t`Back ${skipBy} s`, skipBy), () => player.skip(-skipBy)),
        btn("m-vp-forward", () => glyph(forwardIcon), () => fill(L.forward ?? t`Forward ${skipBy} s`, skipBy), () => player.skip(skipBy)),
      ],
      show("volume") && h(VolumeControl, { player, compact: true, inverse: true, size: "sm", class: "m-vp-volume", motion: props.motion }),
      show("time") && h(TimeDisplay, { player, size: "sm", class: "m-vp-time" }),
      () => fillSlot(props.controlsStart)),
    h("div", { class: "m-vp-group is-end" },
      () => fillSlot(props.controlsEnd),
      () => fillSlot(props.download),
      show("speed") && h(SpeedControl, { player, compact: true, inverse: true, size: "sm", class: "m-vp-speed", motion: props.motion }),
      show("captions") && (() => (refs().length ? h(Menu, { icon: glyph(ccIcon), label: () => L.captions ?? t`Captions`, placement: "top-end", class: () => cx("m-vp-btn m-vp-cc", lang() && "is-on"), items: captionItems }) : null)),
      show("settings") && h(Menu, { icon: glyph(gearIcon), label: () => L.settings ?? t`Settings`, placement: "top-end", class: "m-vp-btn m-vp-settings", items: settingItems }),
      show("pip") && pipSupported && btn("m-vp-pip", () => glyph(pipIcon), () => L.pip ?? t`Picture in picture`, () => void pip(), { pressed: inPip }),
      show("fullscreen") && fsSupported && btn("m-vp-fs", () => glyph(fs() ? exitIcon : fullIcon), () => (fs() ? L.exitFullscreen ?? t`Exit full screen` : L.fullscreen ?? t`Full screen`), () => void toggleFullscreen(), { pressed: fs }),
    )),
  ));

  // ── layers ────────────────────────────────────────────────────────────────────────────────────────────────────────
  const topEl = h("div", { class: "m-vp-top m-vp-chrome" }, () => {
    const tp = props.top;
    if (tp === false || tp === null) return null;
    if (tp !== undefined && tp !== true) return fillSlot(tp);
    const title = val(props.title) ?? player.item()?.title;
    return title ? h("div", { class: "m-vp-title" }, title) : null;
  }) as HTMLElement;
  const scrimEl = h("div", { class: "m-vp-scrim m-vp-chrome", "aria-hidden": "true" }) as HTMLElement;
  const barHost = h("div", { class: "m-vp-barhost" }, bar) as HTMLElement;
  const chromeEls = [topEl, scrimEl, barHost];
  const centerEl = h("div", { class: "m-vp-center" }, () => {
    const c = props.center;
    if (c === false || c === null) return null;
    if (c !== undefined && c !== true) return fillSlot(c);
    return h(PlayButton, { player, variant: "glass", size: "xl", class: "m-vp-bigplay", motion: () => (motionOff() ? false : undefined) });
  }) as HTMLElement;
  const pill = (cls: string, on_: () => boolean, body: () => unknown): Element => {
    const el = h("div", { class: () => cx("m-vp-pill", cls, on_() && "is-on"), "aria-hidden": "true" }, body) as HTMLElement;
    effect(() => { if (on_()) untrack(() => run("pill", el, popIn, { on: true })); });
    return el;
  };
  const clock = (s: number): string => formatTime(s, { hours: untrack(player.duration) >= 3600 });
  const status = h("div", { class: "m-vp-status" },
    () => (spin() && props.spinner !== false ? h("div", { class: "m-vp-spinner" }, props.spinner != null && props.spinner !== true ? props.spinner : h(Spinner, { size: "lg", label: () => L.loading ?? t`Loading` })) : null),
    pill("m-vp-fast", boosted, () => [glyph(fastIcon), `${props.holdRate ?? 2}×`]),
    pill("m-vp-scrub", () => scrub() != null, () => { const s = scrub(); return s ? [h("strong", {}, clock(s.at)), h("span", {}, `${s.delta < 0 ? "−" : "+"}${clock(Math.abs(s.delta))}`)] : null; }),
    () => { const e = error(); return e ? h("div", { class: "m-vp-error", role: "alert" }, e) : null; },
  );
  const sheetEl = (): unknown => {
    if (sheet() !== "captions") return null;
    const el = h("div", { class: "m-vp-sheet", role: "dialog", "aria-label": () => L.captionStyle ?? t`Caption style` },
      h("div", { class: "m-vp-sheet-head" }, h("strong", {}, () => L.captionStyle ?? t`Caption style`),
        h(IconButton, { icon: glyph(closeIcon), label: () => L.close ?? t`Close`, size: "sm", onClick: () => sheet.set(null) })),
      h(CaptionSettings, { class: "m-vp-capset" })) as HTMLElement;
    untrack(() => {
      dismiss(el, { onDismiss: () => sheet.set(null) });
      queueMicrotask(() => (el.querySelector("button, [tabindex='0']") as HTMLElement | null)?.focus());
    });
    return el;
  };

  // the stage: the picture with every layer; the YouTube / Vimeo case draws the safe embed instead
  const embedNode = signal<Node | null>(null);
  effect(() => {
    const url = embed();
    if (!url) return;
    const host = new URL(url).hostname.replace(/^www\./, "");
    const link = (): Node => h(Button, { variant: "link", href: url as ButtonHref, target: "_blank", rel: "noopener noreferrer", class: "m-vp-embed-link", children: fill(L.embed ?? t`Watch on ${host}`, host) }) as Node;
    embedNode.set(link());
    import(/* @vite-ignore */ SAFE_EMBED as string).then((m: { SafeEmbed?: (p: object) => unknown }) => {
      if (m.SafeEmbed && untrack(embed) === url) embedNode.set(h(m.SafeEmbed as (p: object) => Element, { url, title: () => val(props.title) }) as Node);
    }, () => {});
  });
  const stage = h("div", {
    class: "m-vp-stage", style: () => {
      const a = val(props.aspect);
      return { "aspect-ratio": a == null || a === "auto" ? natural() ?? "16 / 9" : String(a) };
    },
  }, () => (embed() ? embedEl : layers)) as HTMLElement;
  const embedEl = h("div", { class: "m-vp-embed" }, embedNode);
  const layers = [
    video,
    h(CaptionOverlay, { player, tracks: () => refs(), lang: () => lang() ?? "off", class: "m-vp-captions", motion: props.motion, onCue: props.onCue }),
    surface, ripples[-1].el, ripples[1].el,
    h("div", { class: "m-vp-overlay" }, () => fillSlot(props.overlay)),
    centerEl, status,
    () => (player.ended() && props.end != null ? h("div", { class: "m-vp-end" }, fillSlot(props.end)) : null),
    scrimEl, topEl, barHost, sheetEl,
    () => { const n = fillSlot(props.panel); return n == null || n === false ? null : h("div", { class: "m-vp-panel" }, n); },
  ];

  root = h("div", {
    ...rest(props, OWN),
    class: () => cx("m-vp", !active() && "m-vp-idle", player.playing() && "is-playing", touch() && "is-touch", fs() && "is-fullscreen m-overlay-scope", inPip() && "is-pip",
      spin() && "is-waiting", player.ended() && "is-ended", player.ended() && props.end != null && "is-end-screen", !!error() && "is-error", val(props.fit) === "cover" && "is-cover", sheet() && "has-sheet", val(props.class)),
    role: "region", "aria-label": () => L.region ?? val(props.title) ?? t`Video player`, tabindex: "-1",
    onPointerMove: (e: PointerEvent) => { if (e.pointerType === "mouse") { touch.set(false); wake(); } },
    onPointerLeave: (e: PointerEvent) => { if (e.pointerType === "mouse" && untrack(player.playing) && !busy()) { clearTimeout(idleTimer); active.set(false); } },
    onKeyDown: () => { keyboard = true; wake(); },
    onFocusIn: () => { if (keyboard) wake(); },
  }, stage) as HTMLElement;

  // keys: the shared media keys inside the player, C for captions
  if (props.keys !== false) {
    const k = typeof props.keys === "object" ? props.keys : {};
    mediaKeys(player, { target: root, longStep: skipBy, onFullscreen: () => void toggleFullscreen(), ...k });
    if (k.captions !== false) hotkeys.bind(k.captions ?? "c", toggleCaptions, { description: () => L.captions ?? t`Captions`, group: () => t`Media`, when: (e) => root.contains(e.target as Node) });
  }
  if (props.autoplay) queueMicrotask(() => { if (!untrack(player.playing)) void player.play(); });
  queueMicrotask(() => props.onReady?.(handle));
  return root;
}

// ── default animations (all on the engine; each replaceable through `animations`) ─────────────────────────────────
const fadeChrome: VideoAnimation = (el, { on }) => play(el, [{ opacity: on ? 0 : 1 }, { opacity: on ? 1 : 0 }], { duration: on ? 160 : 380, easing: "out", fill: "none" });
const rippleRing: VideoAnimation = (el) => play(el, [{ opacity: 0.55, transform: "scale(.2)" }, { opacity: 0, transform: "scale(1)" }], { duration: 560, easing: "out", fill: "none" });
const popIn: VideoAnimation = (el) => play(el, [{ opacity: 0, transform: "scale(.7)" }, { opacity: 1, transform: "none" }], { duration: 220, easing: "back", fill: "none" });
