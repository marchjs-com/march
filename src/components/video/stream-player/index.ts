// StreamPlayer (march/video): the streaming-service player of a series or a film. It is VideoPlayer (march/player) with
// a cinematic chrome and the streaming parts of this family placed on it: a top bar with back, the series and the
// episode; the age rating for the first seconds; Skip intro / recap (SkipButton); the next-episode card in the credits
// while the picture shrinks aside (UpNext); "Are you still watching?" after a run of autoplayed episodes (StillWatching);
// "Resume from 12:34" (ResumePrompt); the liquid buffering veil (BufferingVeil); an episodes panel (EpisodeList), an
// audio and subtitles panel (TrackPanel), the quality menu (QualityMenu) and cast (CastButton) in the bar. Double tap
// ±10 s, J / K / L, arrows and the gestures come from VideoPlayer. Every part can be turned off (`parts`), every text
// replaced (`labels`) and every motion stopped (`motion={false}`).
//
// Semantic pseudocode (semantic-map vocabulary):
//   READ prop items | seasons, current, title, rating, resume, upNextSeconds, stillWatchingAfter, parts, labels, motion
//   STATE current id, panel (episodes | tracks | null), autoRun (episodes autoplayed in a row), resume / still open
//   DERIVE order (seasons flattened), item, next, credits start, in credits (UpNext open)
//   COMPOSE VideoPlayer, SkipButton, UpNext, StillWatching, ResumePrompt, BufferingVeil, EpisodeList, TrackPanel,
//           QualityMenu, CastButton, AgeBadge, IconButton, LiveStatus
//   ON pointerdown | keydown (own root) → autoRun 0       ON key Escape (panel) → close
//   REACT item → load + resume prompt + announce; time → progress every 5 s; ended → next
//   ANIMATE volume fade-in (attenuate on the motion clock), credits shrink (CSS transition)   RESPECT reduced-motion [still()]
//   EMIT itemChange, progress, back, exit, ended          TRANSLATE text
import "./stream-player.css";
import { h } from "../../../dom/h.ts";
import { signal, computed, effect, untrack } from "../../../core/reactive.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, glyph, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import type { Handler } from "../../../core/util.ts";
import { still } from "../../../motion/engine/parts.ts";
import { defineIcon } from "../../../icons/svg.ts";
import { arrowLeft } from "../../../icons/glyphs/arrowLeft.ts";
import type { MediaPlayerHandle } from "../../../av/index.ts";
import type { VideoHandle } from "../../../av/types.ts";
import type { Chapter, Thumbnail } from "../../../captions/model.ts";
import { VideoPlayer, type VideoPlayerProps } from "../../player/video-player/index.ts";
import type { CaptionTrackRef } from "../../player/caption-overlay/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { LiveStatus } from "../../feedback/live-status/index.ts";
import { SkipButton, type SkipRange } from "../skip-button/index.ts";
import { UpNext } from "../up-next/index.ts";
import { StillWatching } from "../still-watching/index.ts";
import { ResumePrompt } from "../resume-prompt/index.ts";
import { BufferingVeil } from "../buffering-veil/index.ts";
import { EpisodeList, type Episode } from "../episode-list/index.ts";
import { TrackPanel, type AudioTrack, type SubtitleTrack } from "../track-panel/index.ts";
import { QualityMenu, type QualitySource } from "../quality-menu/index.ts";
import { CastButton } from "../cast-button/index.ts";
import { AgeBadge } from "../age-badge/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One episode or film of a StreamPlayer: an EpisodeList entry plus what plays. @tr StreamPlayer'ın bir bölümü ya da filmi. */
export interface StreamItem extends Episode {
  /** The video URL. @tr Video adresi. */
  src: string;
  /** Picture before it plays (default `image`). @tr Oynamadan önceki görsel (varsayılan `image`). */
  poster?: string | undefined;
  /** Second line in the top bar and Up next ("S1 · E2"). @tr Üst çubukta ve Sıradaki kartında ikinci satır ("S1 · B2"). */
  subtitle?: string | undefined;
  /** Skippable parts (intro, recap…): SkipButton and Seekbar ranges. @tr Atlanabilir bölümler (giriş, özet…). */
  skip?: readonly SkipRange[] | undefined;
  /** Where the credits start (seconds): Up next shows from here (default 20 s before the end). @tr Jeneriğin başladığı yer (saniye). */
  credits?: number | undefined;
  /** Caption languages (VideoPlayer `tracks`). @tr Altyazı dilleri (VideoPlayer `tracks`). */
  tracks?: readonly CaptionTrackRef[] | undefined;
  /** Chapters on the Seekbar. @tr Seekbar üzerindeki bölümler. */
  chapters?: readonly Chapter[] | undefined;
  /** Seekbar preview tiles, or a WebVTT thumbnails URL. @tr Seekbar önizleme kareleri ya da WebVTT adresi. */
  thumbnails?: readonly Thumbnail[] | string | undefined;
  /** Audio languages for the tracks panel (default: the ones the browser exposes). @tr İzler paneli için ses dilleri. */
  audio?: readonly AudioTrack[] | undefined;
  /** Subtitle entries for the tracks panel (default: from `tracks`; ids are caption languages). @tr İzler paneli için altyazılar. */
  subtitles?: readonly SubtitleTrack[] | undefined;
  /** Qualities for the quality menu. @tr Kalite menüsü için kaynaklar. */
  sources?: readonly QualitySource[] | undefined;
  /** Age rating ("13+", "PG-13"). @tr Yaş sınırı ("13+", "PG-13"). */
  rating?: string | undefined;
  /** Content descriptors next to the rating ("violence"). @tr Yaş sınırının yanındaki içerik uyarıları. */
  descriptors?: readonly string[] | undefined;
}

/** A season of a StreamPlayer. @tr StreamPlayer'ın bir sezonu. */
export interface StreamSeason { id: string | number; title: string; items: readonly StreamItem[] }

/** Parts that can be turned off (each default true). @tr Kapatılabilir parçalar (her biri varsayılan true). */
export interface StreamPlayerParts {
  /** Skip intro / recap. @tr Girişi / özeti atla. */
  skip?: boolean; upNext?: boolean; stillWatching?: boolean; resume?: boolean; buffering?: boolean;
  /** The episodes panel and its button. @tr Bölümler paneli ve düğmesi. */
  episodes?: boolean;
  /** The audio and subtitles panel and its button. @tr Ses ve altyazı paneli ve düğmesi. */
  tracks?: boolean; quality?: boolean; cast?: boolean;
  /** The age rating at the start of an episode. @tr Bölüm başındaki yaş sınırı. */
  rating?: boolean;
  /** The picture shrinks aside while Up next shows. @tr Sıradaki kartı varken görüntü kenara küçülür. */
  shrink?: boolean;
  /** The top bar (back, series, episode). @tr Üst çubuk (geri, dizi, bölüm). */
  top?: boolean;
}

/** Every text of a StreamPlayer (the parts keep their own `labels` too). @tr StreamPlayer'ın her metni. */
export interface StreamPlayerLabels {
  back?: string; episodes?: string; tracks?: string;
  /** Spoken when an item starts. @tr Bir öğe başlayınca söylenir. */
  nowPlaying?: (title: string) => string;
  /** The region name (default the title). @tr Bölge adı (varsayılan başlık). */
  region?: string;
}

export interface StreamPlayerProps {
  /** The episodes in play order (or give `seasons`). @tr Oynatma sırasındaki bölümler (ya da `seasons`). */
  items?: MaybeFn<readonly StreamItem[] | undefined>;
  /** Seasons of a series: the play order runs through them; the episodes panel gets a season picker. @tr Dizinin sezonları: oynatma sırası bunlardan geçer. */
  seasons?: MaybeFn<readonly StreamSeason[] | undefined>;
  /** The id playing (default the first; follows a changed prop). @tr Oynayan kimlik (varsayılan ilk). */
  current?: MaybeFn<string | number | null | undefined>;
  /** Called when another item starts (picked, next, autoplay). @tr Başka bir öğe başlayınca çağrılır. */
  onItemChange?: Handler<[item: StreamItem]> | undefined;
  /** The series or film name in the top bar. @tr Üst çubuktaki dizi ya da film adı. */
  title?: MaybeFn<string | undefined>;
  /** Back button in the top bar (shown when given). @tr Üst çubuktaki geri düğmesi (verilince görünür). */
  onBack?: Handler<[]> | undefined;
  /** Where the viewer stopped in an item (seconds): over 10 s, ResumePrompt asks first. @tr İzleyicinin bir öğede kaldığı yer (saniye). */
  resume?: ((item: StreamItem) => number | null | undefined) | undefined;
  /** Watched part of an item 0–1 for the episodes panel. @tr Bölümler paneli için izlenen kısım 0–1. */
  progress?: ((item: StreamItem) => number | null | undefined) | undefined;
  /** The time of the item playing, every 5 s and at a pause (save it for `resume`). @tr Oynayan öğenin zamanı, 5 sn'de bir ve duraklayınca. */
  onProgress?: Handler<[item: StreamItem, seconds: number]> | undefined;
  /** Seconds of the Up next countdown (10). @tr Sıradaki geri sayımı (10 sn). */
  upNextSeconds?: MaybeFn<number | undefined>;
  /** Play the next item at the end of the countdown or the video (default true). @tr Geri sayım ya da video bitince sıradakini oynat. */
  autoplayNext?: MaybeFn<boolean | undefined>;
  /** Ask "Are you still watching?" after this many items autoplayed in a row without a touch (3; 0: never). @tr Bu kadar öğe dokunulmadan art arda oynayınca sor (3; 0: asla). */
  stillWatchingAfter?: MaybeFn<number | undefined>;
  /** Exit from "Are you still watching?" (default `onBack`). @tr "Hâlâ izliyor musun?"tan çıkış. */
  onExit?: Handler<[]> | undefined;
  /** The last item ended. @tr Son öğe bitti. */
  onEnded?: Handler<[]> | undefined;
  /** Start playing at once (muted where the browser asks). @tr Hemen oynatmaya başla. */
  autoplay?: boolean | undefined;
  /** Parts to turn off. @tr Kapatılacak parçalar. */
  parts?: StreamPlayerParts | undefined;
  /** More VideoPlayer props (keys, gestures, idleMs, aspect…). @tr Diğer VideoPlayer prop'ları. */
  player?: Partial<VideoPlayerProps> | undefined;
  /** Called with the VideoPlayer handle once. @tr VideoPlayer denetleyicisiyle bir kez çağrılır. */
  onReady?: Handler<[handle: VideoHandle]> | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: StreamPlayerLabels | undefined;
  /** false: no motion (fades, shrink, volume fade-in); reduced motion is respected. @tr false: hareket yok. */
  motion?: MaybeFn<boolean | undefined>;
  /** Extra class on the root. @tr Köke eklenen sınıf. */
  class?: ClassProp;
}

const episodesIcon = /* @__PURE__ */ defineIcon("sp-episodes", ["b:3,5,13,9,1.5", "M19 7v8", "M22 9v4", "M3 18h13"]);
const tracksIcon = /* @__PURE__ */ defineIcon("sp-tracks", ["M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z", "M7 9h4", "M13 9h4", "M7 13h7"]);

/** `<StreamPlayer title="Kuzey" seasons={seasons} resume={(it) => saved[it.id]} onProgress={(it, s) => save(it.id, s)} onBack={close} />` */
export function StreamPlayer(props: StreamPlayerProps): Element {
  const L = (): StreamPlayerLabels => props.labels ?? {};
  const on = (k: keyof StreamPlayerParts): boolean => props.parts?.[k] !== false;
  const order = computed((): readonly StreamItem[] => val(props.seasons)?.flatMap((s) => s.items) ?? val(props.items) ?? []);
  const currentId = signal<string | number | null>(untrack(() => val(props.current)) ?? null);
  effect(() => { const c = val(props.current); if (c != null) untrack(() => currentId.set(c)); });
  const index = computed(() => { const list = order(), id = currentId(); const i = list.findIndex((x) => x.id === id); return i < 0 ? 0 : i; });
  const item = computed((): StreamItem | null => order()[index()] ?? null);
  const next = computed((): StreamItem | null => { const list = order(); for (let i = index() + 1; i < list.length; i++) if (!list[i]!.locked) return list[i]!; return null; });

  const handle = signal<VideoHandle | null>(null);
  const panel = signal<"episodes" | "tracks" | null>(null);
  const autoRun = signal(0), stillOpen = signal(false), resumeAt = signal(0), resumeOpen = signal(false), cancelled = signal(false);
  const say = signal("");
  let autoStarted = false;

  const start = (it: StreamItem, auto: boolean): void => {
    if (it.locked) return;
    autoStarted = auto;
    if (auto) autoRun.set(autoRun.peek() + 1);
    currentId.set(it.id);
  };
  const goNext = (auto: boolean): void => { const n = next.peek(); if (n) start(n, auto); else props.onEnded?.(); };

  // a new item: Up next armed again, resume asked, volume faded in, announced, the still-watching check
  effect(() => {
    const it = item();
    if (!it) return;
    untrack(() => {
      cancelled.set(false);
      say.set(L().nowPlaying?.(it.title) ?? t`Now playing: ${it.title}`);
      props.onItemChange?.(it);
      const at = on("resume") ? props.resume?.(it) ?? 0 : 0;
      resumeAt.set(at); resumeOpen.set(at > 10);
      const limit = val(props.stillWatchingAfter) ?? 3;
      stillOpen.set(on("stillWatching") && autoStarted && limit > 0 && autoRun.peek() >= limit);
      const p = handle.peek();
      if (p && (resumeOpen.peek() || stillOpen.peek())) p.pause();
    });
  });

  // progress every 5 s and at a pause
  const report = (): void => { const p = handle.peek(), it = item.peek(); if (p && it) props.onProgress?.(it, p.time()); };
  effect(() => { const p = handle(); if (!p) return; Math.floor(p.time() / 5); if (p.playing()) untrack(report); });
  effect(() => { const p = handle(); if (p && !p.playing()) untrack(report); });

  // the credits: Up next shows (and the picture shrinks) from `credits` (else 20 s before the end)
  const creditsAt = (): number => { const p = handle(), it = item(); if (!p || !it) return Infinity; const d = p.duration(); return it.credits ?? (d > 40 ? d - 20 : Infinity); };
  const upNextOpen = computed(() => { const p = handle(); return !!p && on("upNext") && !!next() && !cancelled() && !resumeOpen() && !stillOpen() && p.time() >= creditsAt(); });

  // the handle: the slots get it while the player is drawn (onReady comes a microtask later)
  const bind = (p: VideoHandle): void => {
    if (handle.peek() === p) return;
    handle.set(p);
    // cinematic start: the sound fades in on the motion clock at each first play of an item
    let faded: unknown = null;
    p.on("play", () => {
      const it = item.peek();
      if (!it || faded === it.id) return;
      faded = it.id;
      const fx = p as unknown as Partial<MediaPlayerHandle>;
      if (typeof fx.attenuate === "function" && !still(props.motion)) { fx.attenuate("m-stream-in", 0); fx.attenuate("m-stream-in", 1, 900); }
    });
    p.on("ended", () => { if (val(props.autoplayNext) !== false && next.peek()) goNext(true); else if (!next.peek()) props.onEnded?.(); });
  };

  const iconBtn = (cls: string, icon: unknown, label: () => string, pressed: () => boolean, onClick: () => void): unknown =>
    h(IconButton, { class: cx("m-vp-btn", cls), icon: () => glyph(icon as Parameters<typeof glyph>[0]), label, size: "sm", inverse: true, pressed, onClick });
  const toggle = (k: "episodes" | "tracks"): void => { panel.set(panel.peek() === k ? null : k); };

  const subtitlesOf = (it: StreamItem): readonly SubtitleTrack[] =>
    it.subtitles ?? (it.tracks ?? []).map((tk) => ({ id: tk.lang, label: tk.label ?? tk.lang, lang: tk.lang, sdh: tk.kind === "captions" }));
  const audioOf = (it: StreamItem, p: VideoHandle): readonly AudioTrack[] =>
    it.audio ?? p.audioTracks().map((a) => ({ id: a.id, label: a.label || a.lang, lang: a.lang }));

  const top = (p: VideoHandle): unknown => (bind(p), h("div", { class: "m-sp-top" },
    props.onBack ? h(IconButton, { class: "m-vp-btn m-sp-back", icon: arrowLeft, label: () => L().back ?? t`Back`, size: "md", inverse: true, onClick: () => props.onBack?.() }) : null,
    h("div", { class: "m-sp-heading" },
      () => (val(props.title) ? h("span", { class: "m-sp-series" }, val(props.title)) : null),
      () => { const it = item(); return it ? h("span", { class: "m-sp-episode" }, it.subtitle ? h("b", null, it.subtitle, " ") : null, it.title) : null; }),
    () => (on("rating") && item()?.rating && p.time() < 8 && !resumeOpen()
      ? h(AgeBadge, { class: "m-sp-rating", rating: item()!.rating!, descriptors: item()!.descriptors, variant: "glass", size: "md" }) : null)));

  const overlay = (p: VideoHandle): unknown => untrack(() => (bind(p), [
    on("buffering") ? h(BufferingVeil, { player: p, motion: props.motion }) : null,
    on("skip") ? h(SkipButton, { player: p, ranges: () => item()?.skip ?? [], hide: () => (on("upNext") && next() ? ["credits" as const] : []), motion: () => (still(props.motion) ? false : undefined) }) : null,
    on("upNext") ? h(UpNext, {
      class: "m-sp-upnext", open: upNextOpen, seconds: () => val(props.upNextSeconds) ?? 10, autoplay: () => val(props.autoplayNext) !== false,
      item: () => { const n = next(); return { title: n?.title ?? "", subtitle: n?.subtitle, image: n?.image ?? n?.poster, description: n?.description, duration: n?.duration }; },
      onPlay: () => goNext(true), onCancel: () => cancelled.set(true), motion: () => (still(props.motion) ? false : undefined),
    }) : null,
    on("resume") ? h(ResumePrompt, {
      open: resumeOpen, position: resumeAt, duration: () => p.duration() || item()?.duration, title: () => item()?.title, image: () => item()?.poster ?? item()?.image,
      onResume: (s: number) => { resumeOpen.set(false); p.seek(s); p.play().catch(() => {}); },
      onRestart: () => { resumeOpen.set(false); p.seek(0); p.play().catch(() => {}); },
      motion: () => (still(props.motion) ? false : undefined),
    }) : null,
    on("stillWatching") ? h(StillWatching, {
      player: p, open: stillOpen, title: () => val(props.title) ?? item()?.title, image: () => item()?.poster ?? item()?.image,
      onContinue: () => { stillOpen.set(false); autoRun.set(0); p.play().catch(() => {}); },
      onExit: () => { stillOpen.set(false); autoRun.set(0); (props.onExit ?? props.onBack)?.(); },
      motion: () => (still(props.motion) ? false : undefined),
    }) : null,
  ]));

  const controlsEnd = (p: VideoHandle): unknown => untrack(() => [
    on("episodes") && order().length > 1 ? iconBtn("m-sp-episodes-btn", episodesIcon, () => L().episodes ?? t`Episodes`, () => panel() === "episodes", () => toggle("episodes")) : null,
    on("tracks") ? iconBtn("m-sp-tracks-btn", tracksIcon, () => L().tracks ?? t`Audio and subtitles`, () => panel() === "tracks", () => toggle("tracks")) : null,
    on("quality") ? () => ((item()?.sources?.length ?? 0) > 1 ? h(QualityMenu, { sources: item()!.sources!, player: p, inverse: true }) : null) : null,
    on("cast") ? h(CastButton, { player: p }) : null,
  ]);

  const panelSlot = (p: VideoHandle): unknown => {
    const k = panel();
    return untrack(() => {
      const it = item();
      if (!k || !it) return null;
      const body = k === "episodes"
        ? h(EpisodeList, {
          class: "m-sp-episodes", inverse: true, current: () => item()?.id ?? null, progress: props.progress as ((e: Episode) => number | null | undefined) | undefined,
          ...(val(props.seasons) ? { seasons: () => val(props.seasons) } : { items: () => order() }),
          onPick: (e: Episode) => { const found = order().find((x) => x.id === e.id); if (found) { autoRun.set(0); start(found, false); panel.set(null); } },
          motion: () => (still(props.motion) ? false : undefined),
        })
        : h(TrackPanel, {
          class: "m-sp-tracks", inverse: true, audio: () => audioOf(it, p), subtitles: () => subtitlesOf(it), subtitleValue: () => p.textTrack(),
          onAudio: (id: string) => p.setAudioTrack(id), onSubtitle: (id: string | null) => p.setTextTrack(id), motion: () => (still(props.motion) ? false : undefined),
        });
      return h("div", { class: "m-sp-panel", onKeyDown: (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); panel.set(null); } } }, body);
    });
  };

  const vp = props.player ?? {};
  return h("div", {
    class: () => cx("m-sp", upNextOpen() && on("shrink") && "is-credits", still(props.motion) && "is-still", val(props.class)),
    onPointerDown: () => autoRun.set(0), onKeyDown: () => autoRun.set(0),
  },
  h(VideoPlayer, {
    ...vp,
    class: cx("m-sp-video", vp.class as string | undefined),
    src: () => item()?.src, poster: () => item()?.poster ?? item()?.image, title: () => val(props.title) ?? item()?.title,
    tracks: () => item()?.tracks, ranges: () => item()?.skip,
    get chapters() { return item()?.chapters; },
    get thumbnails() { return item()?.thumbnails; },
    autoplay: props.autoplay, motion: props.motion,
    labels: { ...(vp.labels ?? {}), ...(L().region ? { region: L().region } : {}) },
    controls: vp.controls ?? (on("tracks") ? ["play", "skip", "volume", "time", "seek", "speed", "settings", "pip", "fullscreen"] : undefined),
    spinner: on("buffering") ? false : vp.spinner,
    onReady: (p: VideoHandle) => { bind(p); props.onReady?.(p); },
    ...(on("top") ? { top } : {}),
    overlay, controlsEnd, panel: panelSlot,
  }),
  h(LiveStatus, { class: "m-sp-status", text: say })) as Element;
}
