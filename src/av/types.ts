// The contracts of march/av: a MediaPlayer (one controller over an <audio> / <video> element, or a stand-in without
// one) and a Queue (what plays next). Every control (PlayButton, Seekbar, VolumeControl, SpeedControl, TimeDisplay,
// JogWheel) takes `player` and reads / drives only this interface, so it works the same in every player and alone.
import type { Accessor } from "../core/reactive.ts";
import type { Chapter, CueTrack, PlaylistItem, Thumbnail } from "../captions/model.ts";

/** A buffered or played range in seconds. @tr Saniye cinsinden tamponlanmış ya da çalınmış aralık. */
export interface TimeRange { start: number; end: number }

/** One track the player can play (a queue item). @tr Oynatıcının çalabileceği bir parça. */
export interface MediaItem extends PlaylistItem {
  /** Stable id (default: `src`). @tr Kararlı kimlik (varsayılan `src`). */
  id?: string | undefined;
  /** Video poster or audio cover (URL). @tr Video posteri ya da ses kapağı. */
  cover?: string | undefined;
  /** Caption / lyrics files (URL or already parsed) by language. @tr Dil başına altyazı / söz dosyaları. */
  tracks?: { src?: string | undefined; track?: CueTrack | undefined; lang: string; label?: string | undefined; kind?: "captions" | "subtitles" | "lyrics" | "chapters" | "thumbnails" | undefined; default?: boolean | undefined }[] | undefined;
  chapters?: Chapter[] | undefined;
  thumbnails?: Thumbnail[] | undefined;
  /** Peaks for a waveform (0–1), when known ahead. @tr Dalga biçimi için tepeler (0–1). */
  peaks?: number[] | undefined;
  /** Most-played heat (0–1 per equal slice of the length). @tr En çok çalınan ısı çizgisi. */
  heat?: number[] | undefined;
}

/** Repeat mode. @tr Tekrar kipi. */
export type RepeatMode = "off" | "one" | "all";

/** The one controller every control reads. @tr Her denetimin okuduğu tek denetleyici. */
export interface MediaPlayer {
  /** The element (null for a stand-in or before mount). @tr Öğe. */
  readonly element: Accessor<HTMLMediaElement | null>;
  readonly playing: Accessor<boolean>;
  /** Waiting for data while it should play. @tr Çalması gerekirken veri bekliyor. */
  readonly waiting: Accessor<boolean>;
  readonly ended: Accessor<boolean>;
  /** Current time in seconds (updates on the motion clock while playing, not only on timeupdate). @tr Güncel zaman (saniye). */
  readonly time: Accessor<number>;
  /** Length in seconds (NaN / Infinity for a live stream → 0 and `live()` true). @tr Süre (saniye). */
  readonly duration: Accessor<number>;
  readonly live: Accessor<boolean>;
  readonly buffered: Accessor<TimeRange[]>;
  /** 0–1 (above 1 when boost is on, up to `maxVolume`). @tr 0–1 (güçlendirme açıksa 1'in üstü). */
  readonly volume: Accessor<number>;
  readonly muted: Accessor<boolean>;
  /** Playback rate (0.25–4). @tr Oynatma hızı. */
  readonly rate: Accessor<number>;
  /** Keep pitch while the rate changes (default true). @tr Hız değişirken perdeyi koru. */
  readonly preservePitch: Accessor<boolean>;
  /** A-B loop points (null when off). @tr A-B döngü noktaları. */
  readonly loop: Accessor<{ a: number; b: number | null } | null>;
  readonly error: Accessor<string | null>;
  /** The item playing (from the queue, or the one given). @tr Çalan öğe. */
  readonly item: Accessor<MediaItem | null>;
  /** Chapters of the current item. @tr Güncel öğenin bölümleri. */
  readonly chapters: Accessor<Chapter[]>;
  play(): Promise<void>;
  pause(): void;
  toggle(): Promise<void>;
  /** Seek to seconds (clamped). @tr Saniyeye git. */
  seek(seconds: number): void;
  /** Seek by a delta (±10 s). @tr Göreli atla. */
  skip(delta: number): void;
  setVolume(v: number): void;
  setMuted(m: boolean): void;
  setRate(r: number): void;
  setPreservePitch(on: boolean): void;
  /** Set A (first call), then B (second), then clear (third); or give both. @tr A-B döngüsü. */
  setLoop(a?: number | null, b?: number | null): void;
  /** Load another item (keeps volume, rate). @tr Başka bir öğe yükle. */
  load(item: MediaItem | string): void;
  /** Called with the element when it changes (players attach their <audio>/<video> here). @tr Öğeyi bağla. */
  attach(el: HTMLMediaElement | null): void;
  /** Run `fn` on each event name ("play", "pause", "ended", "seeked", "timeupdate", "loadedmetadata", "item"); returns off. @tr Olaya abone ol. */
  on(type: string, fn: (p: MediaPlayer) => void): () => void;
  dispose(): void;
}

/** The queue: order, shuffle, repeat, up next, reorder. @tr Sıra: düzen, karıştır, tekrar, sıradaki, yeniden sırala. */
export interface Queue {
  readonly items: Accessor<MediaItem[]>;
  /** Index into `items` of what plays now (-1 when empty). @tr Şu an çalanın sırası. */
  readonly index: Accessor<number>;
  readonly current: Accessor<MediaItem | null>;
  readonly shuffle: Accessor<boolean>;
  readonly repeat: Accessor<RepeatMode>;
  /** The play order (indexes into items) after shuffle. @tr Karıştırmadan sonraki çalma sırası. */
  readonly order: Accessor<number[]>;
  /** What plays after the current one, in order. @tr Sıradakiler. */
  readonly upNext: Accessor<MediaItem[]>;
  set(items: MediaItem[], start?: number): void;
  add(item: MediaItem, at?: number | "next" | "end"): void;
  remove(index: number): void;
  move(from: number, to: number): void;
  goto(index: number): void;
  /** Next item; with repeat "all" it wraps; returns false at the end. @tr Sonraki. */
  next(): boolean;
  prev(): boolean;
  setShuffle(on: boolean): void;
  setRepeat(mode: RepeatMode): void;
}

/** One encoding of a video (a quality): `setSource(i, { keepTime })` switches between them. @tr Bir videonun bir kodlaması (kalite). */
export interface VideoSource {
  src: string;
  /** MIME type ("video/webm", "application/vnd.apple.mpegurl"). @tr MIME türü. */
  type?: string | undefined;
  /** Picture height in px (720 → "720p"). @tr Görüntü yüksekliği (px). */
  height?: number | undefined;
  /** Name in the quality menu (default "720p", else the type). @tr Kalite menüsündeki ad. */
  label?: string | undefined;
}
/** A caption / subtitle language of a video player. @tr Bir video oynatıcının altyazı dili. */
export interface VideoTextTrack { id: string; lang: string; label: string; kind?: string | undefined }
/** An audio track of a video (dubbing, commentary; where the browser exposes them). @tr Bir videonun ses parçası. */
export interface VideoAudioTrack { id: string; lang: string; label: string; enabled: boolean }

/**
 * What VideoPlayer hands out (`onReady`, `usePlayer()`): the MediaPlayer it plays through plus the video's own state.
 * @tr VideoPlayer'ın verdiği denetleyici: MediaPlayer ve videonun kendi durumu.
 */
export interface VideoHandle extends MediaPlayer {
  /** The player root is fullscreen. @tr Oynatıcı tam ekranda. */
  readonly fullscreen: Accessor<boolean>;
  /** The chrome is hidden (playing, no pointer movement for `idleMs`). @tr Denetimler gizli (boşta). */
  readonly idle: Accessor<boolean>;
  /** The video is in picture-in-picture. @tr Video resim içinde resimde. */
  readonly pictureInPicture: Accessor<boolean>;
  /** The caption language shown (null: off). @tr Gösterilen altyazı dili (null: kapalı). */
  readonly textTrack: Accessor<string | null>;
  /** Index into `sources()` playing now (-1 without sources). @tr Çalan kaynağın sırası. */
  readonly source: Accessor<number>;
  /** The <video> element. @tr <video> öğesi. */
  readonly video: HTMLVideoElement;
  /** The player's root element (what goes fullscreen). @tr Oynatıcının kök öğesi. */
  readonly root: HTMLElement;
  enterFullscreen(): Promise<void>;
  exitFullscreen(): Promise<void>;
  toggleFullscreen(): Promise<void>;
  /** Toggle picture-in-picture, or set it with `on`. @tr Resim içinde resmi aç / kapat. */
  pip(on?: boolean): Promise<void>;
  /** Show the chrome now (it hides again after `idleMs` while playing). @tr Denetimleri şimdi göster. */
  wake(): void;
  textTracks(): VideoTextTrack[];
  /** Show a caption language (its id is the language), or null for off. @tr Bir altyazı dilini göster ya da kapat. */
  setTextTrack(id: string | null): void;
  /** Audio tracks the browser exposes (empty where it does not). @tr Tarayıcının verdiği ses parçaları. */
  audioTracks(): VideoAudioTrack[];
  /** Enable one audio track (no-op where unsupported). @tr Bir ses parçasını aç. */
  setAudioTrack(id: string): void;
  sources(): VideoSource[];
  /** Switch to another source; `keepTime` (default true) keeps the time and the play state. @tr Başka kaynağa geç. */
  setSource(index: number, opts?: { keepTime?: boolean | undefined }): void;
}
