// AudioPlayer's props and option types (kept apart so the variant files can import them without a cycle).
import type { Accessor } from "../../../core/reactive.ts";
import type { ClassProp, Handler, MaybeFn } from "../../../ui/util.ts";
import type { ColorToken } from "../../../theme/colors.ts";
import type { BackgroundMode, DuckOptions } from "../../../managers/audio/index.ts";
import type { CrossfadeOptions, GaplessOptions, MediaKeysOptions, ResumeOptions } from "../../../av/playback.ts";
import type { MediaItem, MediaPlayer, Queue } from "../../../av/types.ts";
import type { CueTrack } from "../../../captions/model.ts";
import type { AudioPlayerApi } from "./shared.ts";

/** The looks of AudioPlayer. @tr AudioPlayer görünümleri. */
export type AudioPlayerVariant = "full" | "compact" | "mini" | "voice" | "vinyl" | "cassette" | "now-playing" | "island" | "stack" | "widget" | "story" | "audiobook";
/** A control of the control set. @tr Denetim kümesinin bir denetimi. */
export type AudioPlayerControl = "prev" | "next" | "skip" | "seek" | "time" | "volume" | "speed" | "queue" | "sleep";
/** Names of the replaceable animations. @tr Değiştirilebilir animasyonların adları. */
export type AudioPlayerAnimationName = "spin" | "tonearm" | "reels" | "breathe" | "morph";
/**
 * A named animation of your own: `(el, opts) => handle | void`; `opts.on` is the new state (playing, open), `opts.level`
 * the 0–1 level (breathe), `opts.angle` the angle to show (spin, tonearm, reels).
 * @tr Kendi adlı animasyonunuz: `(el, opts) => tutamaç | void`.
 */
export type AudioPlayerAnimation = (el: Element, opts: { on?: boolean; level?: number; angle?: number; from?: DOMRect; to?: DOMRect }) => unknown;
/** A slot: a node, `(api) => node`, or false. @tr Yuva: düğüm, `(api) => düğüm` ya da false. */
export type AudioPlayerSlot = unknown | ((api: AudioPlayerApi) => unknown);
/** A bookmark of the audiobook look. @tr Sesli kitap görünümünün bir yer imi. */
export interface AudioBookmark { time: number; note?: string | undefined; id?: string | undefined }

/** Own texts (each default is translated). @tr Kendi metinleriniz (her varsayılan çevrilir). */
export interface AudioPlayerLabels {
  /** Name of the region before the title ("Audio player"). @tr Bölgenin başlıktan önceki adı. */
  region?: string | undefined; untitled?: string | undefined; prev?: string | undefined; next?: string | undefined;
  back?: string | undefined; forward?: string | undefined; queue?: string | undefined; sleep?: string | undefined;
  sleepOff?: string | undefined; endOfTrack?: string | undefined; nowPlaying?: string | undefined; expand?: string | undefined;
  close?: string | undefined; speed?: string | undefined; unheard?: string | undefined; voice?: string | undefined;
  chapters?: string | undefined; bookmarks?: string | undefined; addBookmark?: string | undefined; note?: string | undefined;
  removeBookmark?: string | undefined; lyrics?: string | undefined; upNext?: string | undefined; swipe?: string | undefined;
  story?: string | undefined; rewound?: string | undefined; noBookmarks?: string | undefined; download?: string | undefined;
}

export interface AudioPlayerProps {
  /** One file to play (URL). @tr Çalınacak tek dosya (adres). */
  src?: MaybeFn<string | undefined>;
  /** One item with its metadata (title, artist, cover, chapters, peaks…). @tr Üst verisiyle tek öğe. */
  item?: MaybeFn<MediaItem | undefined>;
  /** Several items: a queue is made for them. @tr Birden çok öğe: onlar için bir sıra kurulur. */
  items?: readonly MediaItem[] | undefined;
  /** A queue (march/av `queue()`), or items. @tr Bir sıra (march/av `queue()`) ya da öğeler. */
  queue?: Queue | readonly MediaItem[] | undefined;
  /** Index of the item to start with (default 0). @tr Başlanacak öğenin sırası (varsayılan 0). */
  start?: number | undefined;
  /** An existing MediaPlayer to show and drive (the app's own; it is not disposed with the component). @tr Gösterilecek ve sürülecek mevcut oynatıcı (bileşenle birlikte kapatılmaz). */
  player?: MediaPlayer | undefined;
  /** Called once with the api (player, queue, metadata). @tr Bir kez api ile çağrılır (oynatıcı, sıra, üst veri). */
  onReady?: Handler<[api: AudioPlayerApi]> | undefined;
  /** Read title / artist / cover / chapters from the file's tags when the item lacks them (loads march/captions/tags). @tr Öğede yoksa başlık / sanatçı / kapak / bölümleri dosyanın etiketlerinden oku. */
  readTags?: boolean | undefined;
  /** No <audio> element: time runs by itself (previews, tests). @tr <audio> öğesi yok: zaman kendi akar (önizleme, test). */
  virtual?: boolean | undefined;
  /** The look (default "full"). @tr Görünüm (varsayılan "full"). */
  variant?: MaybeFn<AudioPlayerVariant | undefined>;
  /** Size of the "widget" look: s, m (default) or l. @tr "widget" görünümünün boyutu: s, m (varsayılan) ya da l. */
  size?: MaybeFn<"s" | "m" | "l" | undefined>;
  /** Mini look: dock it at the bottom of the screen, outside the page, so it keeps playing across route changes; a text is its key (one per key). @tr Mini görünüm: ekranın altına, sayfanın dışına yerleşir ve sayfa değişince çalmaya devam eder; metin anahtarıdır. */
  sticky?: boolean | string | undefined;
  /** "cover": colours from the cover art (animated between tracks); "accent" (default): the app accent. @tr "cover": renkler kapaktan (parçalar arasında geçişli); "accent" (varsayılan): uygulamanın vurgu rengi. */
  theme?: MaybeFn<"cover" | "accent" | undefined>;
  /** A theme colour token for the controls (default the accent). @tr Denetimlerin tema rengi (varsayılan vurgu). */
  color?: ColorToken | undefined;
  /** Which controls show: true (default, all that fit the look), false, or a list. @tr Hangi denetimler görünür: true (varsayılan), false ya da liste. */
  controls?: MaybeFn<boolean | readonly AudioPlayerControl[] | undefined>;
  /** Seconds of the back button (default 10; 0 hides it). @tr Geri düğmesinin saniyesi (varsayılan 10; 0 gizler). */
  skipBack?: number | undefined;
  /** Seconds of the forward button (default 30; 0 hides it). @tr İleri düğmesinin saniyesi (varsayılan 30; 0 gizler). */
  skipForward?: number | undefined;
  /** Media keys (Space, ←/→, J/K/L, M…) while focus is inside, or their options. @tr Odak içerideyken ortam tuşları ya da seçenekleri. */
  keys?: boolean | MediaKeysOptions | undefined;
  /** Media Session: lock screen, headset buttons, the OS media overlay. @tr Medya Oturumu: kilit ekranı, kulaklık düğmeleri. */
  session?: boolean | undefined;
  /** Start each item where it was left (local storage), or its options. @tr Her öğeyi kaldığı yerden başlat ya da seçenekleri. */
  resume?: boolean | ResumeOptions | undefined;
  /** No gap between queue items (needs a queue and an own player). @tr Sıradaki öğeler arasında boşluk yok. */
  gapless?: boolean | GaplessOptions | undefined;
  /** Crossfade between queue items: seconds or options. @tr Sıradaki öğeler arasında geçiş: saniye ya da seçenekler. */
  crossfade?: number | CrossfadeOptions | undefined;
  /** Minutes offered by the sleep timer menu (default 15, 30, 45, 60). @tr Uyku zamanlayıcısı menüsündeki dakikalar. */
  sleepOptions?: readonly number[] | undefined;
  /** One sound at a time: starting this one pauses the others (default true). @tr Aynı anda tek ses (varsayılan true). */
  exclusive?: boolean | undefined;
  /** Play along with other players (never paused by them, never pauses them). @tr Diğer oynatıcılarla birlikte çal. */
  mix?: boolean | undefined;
  /** Lower the other players while this one plays (default true for "voice"). @tr Bu çalarken diğerlerini kıs ("voice" için varsayılan true). */
  duck?: boolean | DuckOptions | undefined;
  /** Hidden tab: "play", "pause" or "mute" (default: the AudioManager's). @tr Gizli sekme: "play", "pause" ya da "mute". */
  background?: BackgroundMode | undefined;
  /** Download / offline button: a node or `(item) => node`. @tr İndirme / çevrimdışı düğmesi: düğüm ya da `(öğe) => düğüm`. */
  download?: unknown | ((item: MediaItem) => unknown);
  /** Above everything (a node or `(api) => node`). @tr Her şeyin üstünde. */
  top?: AudioPlayerSlot;
  /** Own buttons beside the tools. @tr Araçların yanında kendi düğmeleriniz. */
  actions?: AudioPlayerSlot;
  /** Before the transport buttons. @tr Oynatma düğmelerinden önce. */
  controlsStart?: AudioPlayerSlot;
  /** After the transport buttons. @tr Oynatma düğmelerinden sonra. */
  controlsEnd?: AudioPlayerSlot;
  /** The cover: an image URL, your own node, `(api) => node`, or false. @tr Kapak: görsel adresi, kendi düğümünüz, `(api) => düğüm` ya da false. */
  cover?: AudioPlayerSlot | string;
  /** Title and artist: your own node, `(api) => node`, or false. @tr Başlık ve sanatçı: kendi düğümünüz ya da false. */
  meta?: AudioPlayerSlot;
  /** Below everything. @tr Her şeyin altında. */
  footer?: AudioPlayerSlot;
  /** "voice": your own waveform instead of the peak bars (a node or `(width) => node`). @tr "voice": tepe çubukları yerine kendi dalga biçiminiz. */
  waveform?: unknown;
  /** "voice": peaks 0–1 (default the item's). @tr "voice": 0–1 tepeler (varsayılan öğeninki). */
  peaks?: MaybeFn<readonly number[] | undefined>;
  /** "voice": not listened to yet (a dot); `bind:unheard` clears it on the first play. @tr "voice": henüz dinlenmedi (nokta); `bind:unheard` ilk çalışta temizler. */
  unheard?: MaybeFn<boolean | undefined>;
  /** Writes unheard back (set by `bind:unheard`). @tr unheard'ü geri yazar. */
  setUnheard?: ((v: boolean) => void) | undefined;
  /** "voice": the rates the speed chip walks through (default 1, 1.5, 2). @tr "voice": hız çipinin gezdiği hızlar. */
  rates?: readonly number[] | undefined;
  /** "now-playing": level 0–1 the cover breathes with (an accessor or `{ level() }`). @tr "now-playing": kapağın birlikte nefes aldığı 0–1 düzey. */
  level?: Accessor<number> | (() => number) | { level(): number } | undefined;
  /** "now-playing": lyrics as a node, a parsed CueTrack or a URL (LyricsView). @tr "now-playing": sözler (düğüm, CueTrack ya da adres). */
  lyrics?: unknown | CueTrack | string;
  /** "audiobook": bookmarks; `bind:bookmarks` writes them back (default: kept per book in local storage). @tr "audiobook": yer imleri; `bind:bookmarks` geri yazar. */
  bookmarks?: MaybeFn<readonly AudioBookmark[] | undefined>;
  /** Writes bookmarks back (set by `bind:bookmarks`). @tr Yer imlerini geri yazar. */
  setBookmarks?: ((b: AudioBookmark[]) => void) | undefined;
  /** "audiobook": seconds rewound when playing again after a pause of the sleep timer (default 15; 0 = off). @tr "audiobook": uyku zamanlayıcısının duraklatmasından sonra yeniden çalınca geri sarılan saniye. */
  rewind?: number | undefined;
  /** "audiobook": the book's id for the remembered speed and bookmarks (default the item id). @tr "audiobook": hatırlanan hız ve yer imleri için kitap kimliği. */
  book?: string | undefined;
  /** Open the queue somewhere else (instead of the Playlist popover). @tr Sırayı başka bir yerde aç. */
  onQueue?: Handler<[queue: Queue]> | undefined;
  /** The item changed. @tr Öğe değişti. */
  onTrackChange?: Handler<[item: MediaItem | null]> | undefined;
  /** Playback started. @tr Çalma başladı. */
  onPlay?: Handler<[]> | undefined;
  /** Playback paused. @tr Çalma duraklatıldı. */
  onPause?: Handler<[]> | undefined;
  /** The item played to its end. @tr Öğe sonuna kadar çaldı. */
  onEnded?: Handler<[]> | undefined;
  /** Time in seconds while playing. @tr Çalarken saniye cinsinden zaman. */
  onTimeUpdate?: Handler<[seconds: number]> | undefined;
  /** "mini" / "island": opened or closed. @tr "mini" / "island": açıldı ya da kapandı. */
  onExpand?: Handler<[open: boolean]> | undefined;
  /** The sticky mini player was closed. @tr Yapışkan mini oynatıcı kapatıldı. */
  onClose?: Handler<[]> | undefined;
  /** Motion: true (default) or false / "none" (nothing moves). Reduced motion is respected. @tr Hareket: true (varsayılan) ya da false / "none". */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Each named animation: false turns it off, a function replaces it. @tr Her adlı animasyon: false kapatır, işlev değiştirir. */
  animations?: Partial<Record<AudioPlayerAnimationName, AudioPlayerAnimation | false>> | undefined;
  /** Own texts. @tr Kendi metinleriniz. */
  labels?: AudioPlayerLabels | undefined;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
  [attr: string]: unknown;
}
