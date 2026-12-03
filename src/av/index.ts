// march/av: one controller over an <audio> / <video> element (or a stand-in without one), the play queue, and small
// time helpers. Every media control (PlayButton, Seekbar, VolumeControl, SpeedControl, TimeDisplay, JogWheel) reads
// and drives the MediaPlayer interface (types.ts).
//
//   import { mediaPlayer, queue, connectQueue, formatTime } from "march/av";
//   const player = mediaPlayer("/media/song.mp3");          // attach the element later: <audio ref={player.attach} />
//   const q = queue(items, { repeat: "all" });  connectQueue(player, q);
//   player.time()  player.duration()  player.play()  player.seek(83)  player.setLoop(10, 20)
//   formatTime(83) → "1:23"   formatTime(161, { remaining: true }) → "-2:41"   momentUrl(location.href, 83) → "…#t=1:23"
//
// Time follows the motion engine's clock while playing (read every frame, not only on timeupdate), so seekbars glide.
// Without an element the player is a "virtual" stand-in: play() advances time by itself up to `duration` (demos, tests).
// Players register with the AudioManager (march/managers/audio): one sound at a time, ducking, remembered volume.
import { signal, computed, effect, batch, untrack, createRoot, getOwner, onCleanup, type Accessor } from "../core/reactive.ts";
import { t, messages } from "../core/i18n.ts";
import { on, clamp } from "../core/util.ts";
import { onFrame } from "../motion/engine/clock.ts";
import { audioManager, type AudioRegisterOptions } from "../managers/audio/index.ts";
import type { Chapter, Cue } from "../captions/model.ts";
import type { MediaItem, MediaPlayer, Queue, RepeatMode, TimeRange } from "./types.ts";
import tr from "./tr.ts";

export type { MediaItem, MediaPlayer, Queue, RepeatMode, TimeRange } from "./types.ts";
export type { VideoHandle, VideoSource, VideoTextTrack, VideoAudioTrack } from "./types.ts";
export * from "./context.ts";
messages("tr", tr);

/** Options of mediaPlayer(). @tr mediaPlayer() seçenekleri. */
export interface MediaPlayerOptions {
  /** Length in seconds before metadata arrives; the length of a virtual (element-less) player. @tr Üst veri gelmeden önceki süre; öğesiz oynatıcının süresi. */
  duration?: number | undefined;
  /** Start volume 0–1 (default: the remembered one, else 1). @tr Başlangıç ses düzeyi. */
  volume?: number | undefined;
  /** Start muted. @tr Sessiz başla. */
  muted?: boolean | undefined;
  /** Start rate (0.25–4). @tr Başlangıç hızı. */
  rate?: number | undefined;
  /** Keep pitch while the rate changes (default true). @tr Hız değişirken perdeyi koru. */
  preservePitch?: boolean | undefined;
  /** Allow volume above 1: `true` up to 2, or the maximum. The element stays ≤ 1; `gain()` carries the rest for march/av/fx. @tr 1'in üstünde ses: true (2'ye kadar) ya da üst sınır. */
  boost?: boolean | number | undefined;
  /** Start playing as soon as an item is loaded. @tr Öğe yüklenince çalmaya başla. */
  autoplay?: boolean | undefined;
  /** Register with the AudioManager (default true), or its options (`mix`, `duck`, `background`); `false` keeps it out. @tr Ses yöneticisine kayıt (varsayılan açık). */
  manager?: false | AudioRegisterOptions | undefined;
}

/** What mediaPlayer() returns: the MediaPlayer plus volume layers for fx, fades and ducking. @tr mediaPlayer() dönüşü: MediaPlayer ve ses katmanları. */
export interface MediaPlayerHandle extends MediaPlayer {
  /** Highest volume setVolume accepts (1, or the boost maximum). @tr setVolume'un kabul ettiği en yüksek ses. */
  readonly maxVolume: number;
  /** Gain above the element's volume that march/av/fx applies (1 unless boosted). @tr Öğe sesinin üstündeki kazanç (fx uygular). */
  readonly gain: Accessor<number>;
  /** The volume the element really gets: min(volume, 1) × every attenuation layer (0 when muted). @tr Öğenin gerçekten aldığı ses. */
  readonly level: Accessor<number>;
  /** No element attached: time advances by itself. @tr Öğe bağlı değil: zaman kendi ilerler. */
  readonly virtual: Accessor<boolean>;
  /**
   * Scale the element volume by a named layer (crossfade, sleep fade, ducking, background mute); layers multiply, 1
   * removes it. With `fade` (ms) it ramps on the motion clock. The `volume()` the user set is never changed.
   * @tr Adlı bir katmanla öğe sesini ölçekle; katmanlar çarpılır, 1 kaldırır; `fade` ile yumuşak geçiş.
   */
  attenuate(key: string, scale: number, fade?: number): void;
}

type Listener = (p: MediaPlayer) => void;
const BRAND = Symbol.for("march.mediaPlayer");
/** True for a player made by mediaPlayer() (checks the `Symbol.for("march.mediaPlayer")` brand), false for an element or anything else. @tr mediaPlayer() ile yapılmış bir oynatıcı mı. */
export const isMediaPlayer = (x: unknown): x is MediaPlayer => !!x && typeof x === "object" && (x as Record<symbol, unknown>)[BRAND] === true;
const ERRORS = [
  () => t`Playback failed`, () => t`Playback was stopped`, () => t`Network error while loading the media`,
  () => t`The media could not be decoded`, () => t`This media format is not supported`,
];
const toItem = (x: MediaItem | string): MediaItem => (typeof x === "string" ? { src: x, id: x } : { ...x, id: x.id ?? x.src });
const sameSrc = (el: HTMLMediaElement, src: string): boolean => el.getAttribute?.("src") === src || el.src === src || (!!el.src && !!globalThis.location && el.src === new URL(src, globalThis.location.href).href);
const isMedia = (x: unknown): x is HTMLMediaElement => !!x && typeof x === "object" && typeof (x as HTMLMediaElement).play === "function";

/**
 * One controller over an <audio> / <video> element, or a stand-in without one. Give an element, an item, a URL or
 * nothing (attach the element later with `attach`). Listeners end with the owner (or `dispose()`).
 * @tr Bir <audio> / <video> öğesi üzerinde tek denetleyici; öğesiz de çalışır.
 */
export function mediaPlayer(source?: HTMLMediaElement | MediaItem | string | null, opts: MediaPlayerOptions = {}): MediaPlayerHandle {
  const maxVolume = opts.boost ? (typeof opts.boost === "number" ? Math.max(1, opts.boost) : 2) : 1;
  const element = signal<HTMLMediaElement | null>(null, { name: "av.element" });
  const playing = signal(false), waiting = signal(false), ended = signal(false);
  const time = signal(0, { name: "av.time" });
  const raw = signal(opts.duration ?? NaN);
  const buffered = signal<TimeRange[]>([]);
  const volume = signal(clamp(opts.volume ?? 1, 0, maxVolume)), muted = signal(!!opts.muted);
  const rate = signal(clamp(opts.rate ?? 1, 0.25, 4)), pitch = signal(opts.preservePitch ?? true);
  const loop = signal<{ a: number; b: number | null } | null>(null);
  const error = signal<string | null>(null);
  const item = signal<MediaItem | null>(null);
  const layers = signal<Record<string, number>>({});
  const duration = computed(() => { const d = raw(); return Number.isFinite(d) && d > 0 ? d : 0; });
  const live = computed(() => raw() === Infinity);
  const chapters = computed<Chapter[]>(() => item()?.chapters ?? []);
  const level = computed(() => {
    if (muted()) return 0;
    let v = Math.min(1, volume());
    for (const s of Object.values(layers())) v *= s;
    return v;
  });
  const gain = computed(() => Math.max(1, volume()));
  const virtual = computed(() => !element());
  const listeners = new Map<string, Set<Listener>>();
  const ramps = new Map<string, () => void>();
  let handle!: MediaPlayerHandle;
  let stopLoop: (() => void) | null = null;
  let detach: (() => void) | null = null;
  let expected = -1;
  let disposed = false;

  const emit = (type: string): void => { for (const fn of [...(listeners.get(type) ?? [])]) try { fn(handle); } catch (e) { console.error(e); } };
  const applyVolume = (): void => {
    const el = untrack(element);
    if (!el) return;
    expected = untrack(level);
    if (untrack(muted) !== el.muted) el.muted = untrack(muted);
    if (!untrack(muted)) el.volume = expected;
  };
  const applyRate = (): void => {
    const el = untrack(element) as (HTMLMediaElement & { webkitPreservesPitch?: boolean }) | null;
    if (!el) return;
    el.playbackRate = untrack(rate);
    el.preservesPitch = el.webkitPreservesPitch = untrack(pitch);
  };
  const end = (): number => { const it = untrack(item), d = untrack(duration); return it?.end != null ? (d ? Math.min(d, it.end) : it.end) : d; };
  const finish = (): void => {
    const el = untrack(element);
    if (el) { if (!el.paused) el.pause(); }
    batch(() => { playing.set(false); ended.set(true); waiting.set(false); });
    loopOff();
    emit("ended");
  };
  // per frame while playing: read the element's time (or advance the stand-in's), then A-B loop and item end
  const frame = (_t: number, dt: number): void => {
    const el = untrack(element);
    let now = el ? el.currentTime : untrack(time) + (dt / 1000) * untrack(rate);
    const lp = untrack(loop);
    if (lp && lp.b != null && now >= lp.b) { seek(lp.a); return; }
    const e = end();
    if (e > 0 && now >= e && (!el || untrack(item)?.end != null)) { time.set(e); finish(); return; }
    if (!Number.isFinite(now)) now = 0;
    time.set(now);
    if (!el) emit("timeupdate");
  };
  const loopOn = (): void => { stopLoop ??= onFrame(frame, { essential: true }); };
  const loopOff = (): void => { stopLoop?.(); stopLoop = null; };

  const play = async (): Promise<void> => {
    if (disposed) return;
    if (untrack(ended)) seek(untrack(item)?.start ?? 0);
    const el = untrack(element);
    if (el) {
      try { await el.play(); } catch (e) {
        const name = (e as { name?: string })?.name;
        if (name !== "AbortError") error.set(name === "NotAllowedError" ? (ERRORS[1] as () => string)() : (ERRORS[0] as () => string)());
        playing.set(false);
      }
      return;
    }
    if (untrack(playing)) return;
    batch(() => { playing.set(true); ended.set(false); });
    loopOn();
    emit("play");
  };
  const pause = (): void => {
    const el = untrack(element);
    if (el) { el.pause(); return; }
    if (!untrack(playing)) return;
    playing.set(false);
    loopOff();
    emit("pause");
  };
  const seek = (s: number): void => {
    const d = untrack(duration);
    const v = Math.max(0, d ? Math.min(d, s) : s);
    if (!Number.isFinite(v)) return;
    const el = untrack(element);
    if (el) el.currentTime = v;
    batch(() => { time.set(v); if (!d || v < d) ended.set(false); });
    if (!el) emit("seeked");
  };
  const attenuate = (key: string, scale: number, fade = 0): void => {
    ramps.get(key)?.();
    ramps.delete(key);
    const write = (s: number): void => { layers.update((l) => { const n = { ...l }; if (s >= 1) delete n[key]; else n[key] = Math.max(0, s); return n; }); };
    const from = untrack(layers)[key] ?? 1;
    if (fade <= 0 || from === scale) { write(scale); applyVolume(); return; }
    let el = 0;
    const off = onFrame((_t, dt) => {
      el += dt;
      const p = Math.min(1, el / fade);
      write(from + (scale - from) * p);
      applyVolume();
      if (p >= 1) { off(); ramps.delete(key); }
    }, { essential: true });
    ramps.set(key, off);
  };

  const attach = (el: HTMLMediaElement | null): void => {
    if (untrack(element) === el) return;
    detach?.();
    detach = null;
    loopOff();
    element.set(el);
    if (!el) { playing.set(false); return; }
    detach = createRoot((dispose) => {
      const set = (fn: () => void) => (): void => { if (untrack(element) === el) batch(fn); };
      const meta = set(() => { raw.set(el.duration); });
      on(el, "play", () => { set(() => { playing.set(true); ended.set(false); })(); loopOn(); emit("play"); });
      on(el, "playing", set(() => waiting.set(false)));
      on(el, "pause", () => { set(() => { playing.set(false); time.set(el.currentTime); })(); loopOff(); emit("pause"); });
      on(el, "waiting", set(() => waiting.set(true)));
      on(el, "canplay", set(() => waiting.set(false)));
      on(el, "ended", () => { if (untrack(element) !== el || untrack(ended)) return; set(() => time.set(el.currentTime))(); finish(); });
      on(el, "seeked", () => { set(() => time.set(el.currentTime))(); emit("seeked"); });
      on(el, "timeupdate", () => { if (!stopLoop) set(() => time.set(el.currentTime))(); emit("timeupdate"); });
      on(el, "durationchange", meta);
      on(el, "loadedmetadata", () => { meta(); emit("loadedmetadata"); });
      on(el, "progress", set(() => {
        const b = el.buffered, out: TimeRange[] = [];
        if (b) for (let i = 0; i < b.length; i++) out.push({ start: b.start(i), end: b.end(i) });
        buffered.set(out);
      }));
      on(el, "volumechange", set(() => {
        // a change we did not make (native controls): adopt it
        if (el.muted !== untrack(muted)) muted.set(el.muted);
        if (!el.muted && Math.abs(el.volume - expected) > 1e-3) volume.set(clamp(el.volume, 0, maxVolume));
      }));
      on(el, "ratechange", set(() => { if (Math.abs(el.playbackRate - untrack(rate)) > 1e-3) rate.set(el.playbackRate); }));
      on(el, "error", set(() => error.set((ERRORS[el.error?.code ?? 0] ?? ERRORS[0] as () => string)())));
      return dispose;
    }, null);
    applyVolume();
    applyRate();
    // an element without a source gets the item's; one with its own source keeps it (gapless / crossfade swap in a
    // preloaded element, then load() the item it already holds)
    const it = untrack(item), own = el.currentSrc || el.getAttribute?.("src");
    if (it && !own) { el.src = it.src; if (it.start) el.currentTime = it.start; }
    else if (!it && own) item.set({ src: own, id: own });
    batch(() => {
      if (Number.isFinite(el.duration) || el.duration === Infinity) raw.set(el.duration);
      time.set(el.currentTime || untrack(time));
      playing.set(!el.paused && !el.ended);
    });
    if (untrack(playing)) loopOn();
  };

  const load = (x: MediaItem | string): void => {
    const it = toItem(x);
    const was = untrack(playing) || !!opts.autoplay;
    const el = untrack(element);
    const keep = !!el && sameSrc(el, it.src);
    if (el && !keep) { el.src = it.src; if (it.start) el.currentTime = it.start; }
    if (!el) { loopOff(); playing.set(false); }
    batch(() => {
      item.set(it);
      ended.set(false);
      error.set(null);
      loop.set(null);
      if (!keep) { buffered.set([]); time.set(it.start ?? 0); raw.set(el ? it.duration ?? NaN : it.duration ?? opts.duration ?? NaN); }
    });
    emit("item");
    if (was && !(keep && el && !el.paused)) void play();
  };

  handle = {
    element, playing, waiting, ended, time, duration, live, buffered, volume, muted, rate, preservePitch: pitch, loop, error, item, chapters,
    maxVolume, gain, level, virtual,
    play, pause, seek, attenuate, attach, load,
    toggle: () => (untrack(playing) ? (pause(), Promise.resolve()) : play()),
    skip: (d) => seek(untrack(time) + d),
    setVolume(v) { volume.set(clamp(v, 0, maxVolume)); if (v > 0 && untrack(muted)) muted.set(false); applyVolume(); emit("volumechange"); },
    setMuted(m) { muted.set(m); applyVolume(); emit("volumechange"); },
    setRate(r) { rate.set(clamp(r, 0.25, 4)); applyRate(); emit("ratechange"); },
    setPreservePitch(on_) { pitch.set(on_); applyRate(); },
    setLoop(a, b) {
      if (a === null) return loop.set(null) as unknown as void;
      if (a !== undefined) { loop.set({ a, b: b ?? null }); return; }
      const cur = untrack(loop), now = untrack(time);
      if (!cur) loop.set({ a: now, b: null });
      else if (cur.b == null) loop.set(now > cur.a ? { a: cur.a, b: now } : { a: now, b: cur.a });
      else loop.set(null);
    },
    on(type, fn) {
      let s = listeners.get(type);
      if (!s) listeners.set(type, (s = new Set()));
      s.add(fn);
      const off = (): void => { s.delete(fn); };
      if (getOwner()) onCleanup(off);
      return off;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      loopOff();
      for (const off of ramps.values()) off();
      ramps.clear();
      detach?.();
      detach = null;
      unregister?.();
      listeners.clear();
    },
  };

  Object.defineProperty(handle, BRAND, { value: true });
  let unregister: (() => void) | null = null;
  if (opts.manager !== false) {
    const adopt = (["volume", "muted", "rate"] as const).filter((k) => opts[k] === undefined);
    unregister = untrack(() => audioManager.get()).register(handle, { ...(opts.manager ?? {}), adopt });
  }
  if (isMedia(source)) attach(source);
  else if (source) load(source);
  if (getOwner()) onCleanup(() => handle.dispose());
  return handle;
}

/** Options of queue(). @tr queue() seçenekleri. */
export interface QueueOptions {
  /** Index of the first item (default 0). @tr İlk öğenin sırası. */
  start?: number | undefined;
  /** Start shuffled. @tr Karışık başla. */
  shuffle?: boolean | undefined;
  /** Repeat mode (default "off"). @tr Tekrar kipi. */
  repeat?: RepeatMode | undefined;
  /** Random source 0–1 for shuffling (tests: a seeded one). @tr Karıştırma için rastgele kaynağı. */
  random?: (() => number) | undefined;
}

/**
 * The play queue: order, shuffle (the current item stays first), repeat modes, add next / at the end, move, up next.
 * An item object can appear once; adding the same object again adds a copy.
 * @tr Çalma sırası: düzen, karıştır (çalan başta kalır), tekrar, sıradakine / sona ekle, taşı, sıradakiler.
 */
export function queue(initial: MediaItem[] = [], opts: QueueOptions = {}): Queue {
  const rnd = opts.random ?? Math.random;
  const items = signal<MediaItem[]>([]);
  const seq = signal<MediaItem[]>([]); // play order
  const cur = signal<MediaItem | null>(null);
  const shuffle = signal(!!opts.shuffle), repeat = signal<RepeatMode>(opts.repeat ?? "off");
  const index = computed(() => { const c = cur(); return c ? items().indexOf(c) : -1; });
  const order = computed(() => { const l = items(); return seq().map((x) => l.indexOf(x)); });
  const upNext = computed(() => {
    const s = seq(), p = s.indexOf(cur() as MediaItem);
    return repeat() === "all" ? [...s.slice(p + 1), ...s.slice(0, Math.max(0, p))] : s.slice(p + 1);
  });
  const mix = (list: MediaItem[], first: MediaItem | null): MediaItem[] => {
    const rest = list.filter((x) => x !== first);
    for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [rest[i], rest[j]] = [rest[j] as MediaItem, rest[i] as MediaItem]; }
    return first ? [first, ...rest] : rest;
  };
  const reorder = (): void => { const l = untrack(items); seq.set(untrack(shuffle) ? mix(l, untrack(cur)) : l); };
  const own = (it: MediaItem): MediaItem => (untrack(items).includes(it) ? { ...it } : it);
  const step = (d: 1 | -1): boolean => {
    const s = untrack(seq);
    if (!s.length) return false;
    let p = s.indexOf(untrack(cur) as MediaItem) + d;
    if (p < 0 || p >= s.length) {
      if (untrack(repeat) !== "all") return false;
      p = (p + s.length) % s.length;
    }
    cur.set(s[p] as MediaItem);
    return true;
  };
  const q: Queue = {
    items, index, current: cur, shuffle, repeat, order, upNext,
    set(list, start = 0) {
      batch(() => {
        const l = list.map((x, i) => (list.indexOf(x) === i ? x : { ...x }));
        items.set(l);
        cur.set(l[clamp(start, 0, l.length - 1)] ?? null);
        reorder();
      });
    },
    add(item, at = "end") {
      const it = own(item);
      batch(() => {
        const l = [...untrack(items)], c = untrack(cur);
        const i = at === "end" ? l.length : at === "next" ? (c ? l.indexOf(c) + 1 : 0) : clamp(at, 0, l.length);
        l.splice(i, 0, it);
        items.set(l);
        if (!untrack(shuffle)) seq.set(l);
        else {
          const s = [...untrack(seq)];
          s.splice(at === "next" ? s.indexOf(c as MediaItem) + 1 : s.length, 0, it);
          seq.set(s);
        }
        if (!c) cur.set(it);
      });
    },
    remove(i) {
      const l = untrack(items), it = l[i];
      if (!it) return;
      batch(() => {
        const s = untrack(seq), p = s.indexOf(it);
        if (untrack(cur) === it) cur.set(s[p + 1] ?? s[p - 1] ?? null);
        items.set(l.filter((x) => x !== it));
        seq.set(s.filter((x) => x !== it));
      });
    },
    move(from, to) {
      const l = [...untrack(items)];
      const [it] = l.splice(from, 1);
      if (!it) return;
      l.splice(clamp(to, 0, l.length), 0, it);
      batch(() => { items.set(l); if (!untrack(shuffle)) seq.set(l); });
    },
    goto(i) { const it = untrack(items)[i]; if (it) cur.set(it); },
    next: () => step(1),
    prev: () => step(-1),
    setShuffle(on_) { if (on_ === untrack(shuffle)) return; batch(() => { shuffle.set(on_); reorder(); }); },
    setRepeat(m) { repeat.set(m); },
  };
  if (initial.length) q.set(initial, opts.start ?? 0);
  return q;
}

/** Options of connectQueue(). @tr connectQueue() seçenekleri. */
export interface ConnectQueueOptions {
  /** Go to the next item when one ends (default true); gapless / crossfade turn it off and advance themselves. @tr Bitince sonrakine geç. */
  advance?: boolean | undefined;
  /** prev() restarts the item instead when it has played longer than this (s, default 3). @tr Bu kadar çaldıysa prev() başa sarar. */
  restartAfter?: number | undefined;
}
/** What connectQueue() returns. @tr connectQueue() dönüşü. */
export interface QueueLink {
  /** Next item, playing on. @tr Sonraki öğe. */
  next(): boolean;
  /** Restart the item when it has played a while, else the previous one. @tr Başa sar ya da önceki öğe. */
  prev(): boolean;
  dispose(): void;
}

/**
 * Drive `player` from `queue`: the current item is loaded (playing on when it was playing), an ended item moves to
 * the next one, repeat "one" restarts it, repeat "all" wraps. Ends with the owner.
 * @tr Oynatıcıyı sıradan yönet: biten öğe sonrakine geçer, "one" başa sarar, "all" döner.
 */
export function connectQueue(player: MediaPlayer, q: Queue, opts: ConnectQueueOptions = {}): QueueLink {
  return createRoot((dispose) => {
    let last: MediaItem | null = null;
    const sync = (): void => { const c = q.current(); if (c && c !== last) { last = c; untrack(() => player.load(c)); } };
    const stop = effect(sync);
    const offEnded = opts.advance === false ? null : player.on("ended", () => {
      if (untrack(q.repeat) === "one") { player.seek(untrack(q.current)?.start ?? 0); void player.play(); return; }
      if (q.next()) { sync(); void player.play(); }
    });
    const link: QueueLink = {
      next() { const ok = q.next(); if (ok) sync(); return ok; },
      prev() {
        const it = untrack(q.current);
        if (untrack(player.time) - (it?.start ?? 0) > (opts.restartAfter ?? 3)) { player.seek(it?.start ?? 0); return true; }
        const ok = q.prev(); if (ok) sync(); return ok;
      },
      dispose() { stop(); offEnded?.(); dispose(); },
    };
    if (getOwner()) onCleanup(link.dispose);
    return link;
  });
}

export { formatTime, parseTime, parseMoment, momentUrl, type TimeFormat } from "./time.ts";
import { formatTime } from "./time.ts";

/** Options of repeatEach(). @tr repeatEach() seçenekleri. */
export interface RepeatEachOptions {
  /** Silence between repeats in seconds (the player pauses, then goes back). @tr Tekrarlar arasındaki sessizlik. */
  gap?: number | undefined;
}
/** What repeatEach() returns. @tr repeatEach() dönüşü. */
export interface RepeatEach {
  /** Index of the cue being repeated (-1 between cues). @tr Tekrarlanan ipucunun sırası. */
  readonly cue: Accessor<number>;
  /** How many times it has played so far (1…n). @tr Şimdiye dek kaç kez çaldı. */
  readonly count: Accessor<number>;
  dispose(): void;
}

/**
 * Language practice: play each cue `n` times before moving on ("each line 3×"). When the time passes a cue's end and
 * it has played fewer than `n` times, the player goes back to its start (after `gap` seconds of pause). Seeking
 * elsewhere starts counting again. Use it with captions or lyrics cues from march/captions.
 * @tr Her ipucunu sonrakine geçmeden `n` kez çal ("her satır 3×").
 */
export function repeatEach(player: MediaPlayer, cues: Cue[] | Accessor<Cue[]>, n: number, opts: RepeatEachOptions = {}): RepeatEach {
  const list = (): Cue[] => (typeof cues === "function" ? untrack(cues) : cues);
  const cue = signal(-1), count = signal(0);
  let timer: ReturnType<typeof setTimeout> | null = null;
  const at = (s: number): number => list().findIndex((c) => s >= c.start && s < c.end);
  const enter = (j: number): void => batch(() => { cue.set(j); count.set(j < 0 ? 0 : 1); });
  // follows player.time (every frame while playing), not timeupdate (4 per second): the jump back lands on the line end
  const stop = effect(() => {
    const now = player.time();
    untrack(() => {
      if (timer) return;
      const i = cue(), c = list()[i];
      if (c && now >= c.end && now < c.end + 1.5 && count() < n) {
        count.update((x) => x + 1);
        if (!opts.gap) { queueMicrotask(() => player.seek(c.start)); return; }
        player.pause();
        timer = setTimeout(() => { timer = null; player.seek(c.start); void player.play(); }, opts.gap * 1000);
        return;
      }
      const j = at(now);
      if (j !== i && !(c && now >= c.start && now < c.end)) enter(j);
    });
  });
  const offs = [stop];
  const dispose = (): void => { for (const off of offs) off(); if (timer) clearTimeout(timer); };
  if (getOwner()) onCleanup(dispose);
  return { cue, count, dispose };
}
