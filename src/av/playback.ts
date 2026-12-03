// march/av/playback: what a music or podcast app adds on top of a MediaPlayer.
//
//   gapless(player, q, { preload: 5 })                    // the next track waits in a hidden element, no gap at the end
//   crossfade(player, q, { duration: 6, curve: "equal-power" })   // the end of one fades into the next
//   const s = sleepTimer(player, { minutes: 30, fade: 10 });  s.remaining()  s.extend(10)  s.cancel()
//   resumePosition(player, { minimum: 30 })               // podcasts start where they were left (per item id)
//   mediaKeys(player, { target: box, onFullscreen })      // Space/K, ←/→, J/L, ↑/↓, M, F, , . < > and 0–9
//   mediaSession(player, q)                               // lock screen, headset buttons, OS media overlay
//
// gapless and crossfade connect the queue themselves (use them instead of connectQueue). Every helper ends with the
// owner, or with its `dispose()`.
import { signal, computed, effect, untrack, createRoot, getOwner, onCleanup, type Accessor } from "../core/reactive.ts";
import { t, messages } from "../core/i18n.ts";
import { on, clamp } from "../core/util.ts";
import { hotkeys } from "../managers/hotkey/index.ts";
import { persisted } from "../managers/storage/index.ts";
import { connectQueue, type MediaPlayerHandle } from "./index.ts";
import type { MediaItem, MediaPlayer, Queue } from "./types.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** Something to stop. @tr Durdurulabilen bir şey. */
export interface Stoppable { dispose(): void }

// every helper owns a root (its effects and listeners) and ends with the caller's owner too
const owned = <T extends Stoppable>(fn: (dispose: () => void) => T): T => {
  const out = createRoot((d) => fn(d));
  if (getOwner()) onCleanup(() => out.dispose());
  return out;
};
const nextOf = (q: Queue): MediaItem | null => (untrack(q.repeat) === "one" ? untrack(q.current) : untrack(q.upNext)[0] ?? null);
const endOf = (p: MediaPlayer): number => { const it = untrack(p.item), d = untrack(p.duration); return it?.end != null ? (d ? Math.min(d, it.end) : it.end) : d; };
const spareFor = (el: HTMLMediaElement): HTMLMediaElement => {
  const s = globalThis.document.createElement(el.tagName.toLowerCase() === "video" ? "video" : "audio") as HTMLMediaElement;
  s.preload = "auto";
  if (el.crossOrigin) s.crossOrigin = el.crossOrigin;
  return s;
};
const prime = (s: HTMLMediaElement, it: MediaItem): void => {
  s.src = it.src;
  s.load?.();
  if (it.start) s.currentTime = it.start;
};

/** Options of gapless(). @tr gapless() seçenekleri. */
export interface GaplessOptions {
  /** Start loading the next item this many seconds before the end (default 5). @tr Bitişten bu kadar saniye önce yüklemeye başla. */
  preload?: number | undefined;
}

/**
 * Gapless playback for audio: a second hidden element loads the next item before the end and is swapped in when the
 * current one ends (the player's element changes; put the audio element nowhere or let the player own it).
 * Connects the queue itself (ended → next, repeat one → restart).
 * @tr Boşluksuz çalma: sonraki öğe gizli bir öğede önceden yüklenir, bitişte yer değiştirir.
 */
export function gapless(player: MediaPlayerHandle, q: Queue, opts: GaplessOptions = {}): Stoppable {
  return owned((dispose) => {
    const link = connectQueue(player, q, { advance: false });
    let spare: HTMLMediaElement | null = null, ready: MediaItem | null = null;
    effect(() => {
      const now = player.time(), el = player.element();
      untrack(() => {
        const e = endOf(player), next = nextOf(q);
        if (!el || !e || !next || next === untrack(q.current) || ready === next || e - now > (opts.preload ?? 5)) return;
        spare ??= spareFor(el);
        prime(spare, next);
        ready = next;
      });
    });
    const off = player.on("ended", () => {
      if (untrack(q.repeat) === "one") { player.seek(untrack(q.current)?.start ?? 0); void player.play(); return; }
      const next = nextOf(q), old = player.element();
      if (spare && old && next && ready === next) {
        const s = spare;
        spare = old;
        ready = null;
        player.attach(s);
        link.next();
      } else if (!link.next()) return;
      void player.play();
    });
    return { dispose() { off(); link.dispose(); spare?.removeAttribute?.("src"); dispose(); } };
  });
}

/** Fade curve name. @tr Geçiş eğrisi adı. */
export type FadeCurve = "linear" | "equal-power" | "s-curve" | "exp";
/**
 * Volume of a fading-in sound at progress `p` (0–1); the fading-out one gets `fadeCurve(curve, 1 - p)`. Equal power
 * keeps the loudness steady through the middle; s-curve eases both ends; exp rises late (as the ear hears it).
 * @tr Yükselen sesin `p` anındaki düzeyi; azalan için `1 - p`.
 */
export function fadeCurve(curve: FadeCurve, p: number): number {
  const x = clamp(p, 0, 1);
  switch (curve) {
    case "equal-power": return Math.sin((x * Math.PI) / 2);
    case "s-curve": return x * x * (3 - 2 * x);
    case "exp": return x === 0 ? 0 : (2 ** (10 * x) - 1) / 1023;
    default: return x;
  }
}

/** Options of crossfade(). @tr crossfade() seçenekleri. */
export interface CrossfadeOptions {
  /** Fade length in seconds (default 6). @tr Geçiş süresi (saniye). */
  duration?: number | undefined;
  /** Shape of the fade (default "equal-power"). @tr Geçişin biçimi. */
  curve?: FadeCurve | undefined;
}
/** What crossfade() returns. @tr crossfade() dönüşü. */
export interface Crossfade extends Stoppable {
  /** Fade progress 0–1 while two items overlap, else null. @tr İki öğe üst üste çalarken ilerleme. */
  readonly fading: Accessor<number | null>;
}

/**
 * Crossfade between queue items: in the last `duration` seconds the next item starts in a second element and the
 * volumes ramp on the motion clock; then the second element becomes the player's. Items shorter than two fades and
 * repeat "one" just play on. Connects the queue itself.
 * @tr Öğeler arasında çapraz geçiş: son `duration` saniyede sonraki öğe ikinci bir öğede başlar, sesler eğriyle geçer.
 */
export function crossfade(player: MediaPlayerHandle, q: Queue, opts: CrossfadeOptions = {}): Crossfade {
  return owned((dispose) => {
    const len = opts.duration ?? 6, curve = opts.curve ?? "equal-power";
    const link = connectQueue(player, q, { advance: false });
    const fading = signal<number | null>(null);
    let spare: HTMLMediaElement | null = null;
    let run: { b: HTMLMediaElement; next: MediaItem; from: MediaItem | null; at: number; len: number } | null = null;
    const cancel = (): void => {
      if (!run) return;
      run.b.pause();
      run = null;
      player.attenuate("crossfade", 1);
      fading.set(null);
    };
    const swap = (): void => {
      if (!run) return;
      const { b } = run, old = player.element();
      run = null;
      fading.set(null);
      player.attenuate("crossfade", 1);
      player.attach(b);
      link.next();
      if (old) { old.pause(); spare = old; }
    };
    effect(() => {
      const now = player.time(), cur = q.current();
      untrack(() => {
        if (run && (cur !== run.from || now < run.at - 0.5)) { cancel(); return; } // skipped or sought back
        const el = player.element(), e = endOf(player);
        if (!run) {
          const next = nextOf(q);
          if (!el || !e || !next || next === cur || !player.playing() || e < len * 2 || e - now > len) return;
          spare ??= spareFor(el);
          prime(spare, next);
          spare.volume = 0;
          run = { b: spare, next, from: cur, at: now, len: Math.max(0.05, e - now) };
          spare = null;
          void run.b.play()?.catch?.(() => {});
        }
        const p = clamp((now - run.at) / run.len, 0, 1);
        fading.set(p);
        player.attenuate("crossfade", fadeCurve(curve, 1 - p));
        run.b.muted = player.muted();
        run.b.volume = Math.min(1, player.volume()) * fadeCurve(curve, p);
        if (p >= 1) swap();
      });
    });
    const off = player.on("ended", () => {
      if (run) { swap(); return; }
      if (untrack(q.repeat) === "one") { player.seek(untrack(q.current)?.start ?? 0); void player.play(); return; }
      if (link.next()) void player.play();
    });
    return { fading, dispose() { off(); cancel(); link.dispose(); dispose(); } };
  });
}

/** Options of sleepTimer(). @tr sleepTimer() seçenekleri. */
export interface SleepTimerOptions {
  /** Stop after this many minutes. @tr Bu kadar dakika sonra durdur. */
  minutes?: number | undefined;
  /** Stop at the end of the current item instead. @tr Bunun yerine güncel öğenin sonunda durdur. */
  endOfItem?: boolean | undefined;
  /** Fade the volume out over the last seconds (default 10; 0 = none). @tr Son saniyelerde sesi azalt. */
  fade?: number | undefined;
}
/** A running sleep timer. @tr Çalışan uyku zamanlayıcısı. */
export interface SleepTimer extends Stoppable {
  /** Seconds left (reactive). @tr Kalan saniye. */
  readonly remaining: Accessor<number>;
  /** Still counting (false after it stopped the player or was cancelled). @tr Hâlâ sayıyor mu. */
  readonly active: Accessor<boolean>;
  /** Add minutes (a minutes timer). @tr Dakika ekle. */
  extend(minutes: number): void;
  /** Stop counting, leave the player playing. @tr Saymayı bırak, oynatıcı çalmaya devam etsin. */
  cancel(): void;
}

/**
 * Pause the player after some minutes or at the end of the item, fading out over the last seconds.
 * @tr Oynatıcıyı birkaç dakika sonra ya da öğe bitince, sesi azaltarak duraklat.
 */
export function sleepTimer(player: MediaPlayerHandle, opts: SleepTimerOptions): SleepTimer {
  return owned((dispose) => {
    const fade = opts.fade ?? 10;
    const active = signal(true);
    let endAt = Date.now() + (opts.minutes ?? 0) * 60_000;
    const tick = signal(0);
    const remaining = computed(() => {
      if (!active()) return 0;
      if (opts.endOfItem) return Math.max(0, endOf(player) - player.time());
      tick();
      return Math.max(0, (endAt - Date.now()) / 1000);
    });
    let timer: ReturnType<typeof setTimeout> | null = null;
    const loop = (): void => { timer = setTimeout(() => { tick.update((x) => x + 1); if (untrack(active)) loop(); }, untrack(remaining) <= fade + 1 ? 100 : 1000); };
    if (!opts.endOfItem) loop();
    const stop = (pause: boolean): void => {
      if (!untrack(active)) return;
      active.set(false);
      if (timer) clearTimeout(timer);
      if (pause) player.pause();
      player.attenuate("sleep", 1);
    };
    effect(() => {
      const r = remaining();
      untrack(() => {
        if (!active()) return;
        if (r <= (opts.endOfItem ? 0.25 : 0)) { stop(true); return; }
        if (fade > 0 && r <= fade) player.attenuate("sleep", r / fade, opts.endOfItem ? 0 : 100);
        else player.attenuate("sleep", 1);
      });
    });
    const off = player.on("ended", () => stop(true));
    return {
      remaining, active,
      extend(m) { endAt += m * 60_000; tick.update((x) => x + 1); },
      cancel: () => stop(false),
      dispose() { off(); stop(false); dispose(); },
    };
  });
}

/** Options of resumePosition(). @tr resumePosition() seçenekleri. */
export interface ResumeOptions {
  /** Storage key of the saved positions (default "av.resume"). @tr Kayıtlı konumların anahtarı. */
  key?: string | undefined;
  /** Only positions past this many seconds, and not this close to the end, are kept (default 10). @tr Yalnız bu saniyeden sonraki ve sona bu kadar yakın olmayan konumlar. */
  minimum?: number | undefined;
  /** How many items are remembered (oldest dropped first, default 200). @tr Kaç öğe hatırlanır. */
  max?: number | undefined;
  /** Save at most every this many seconds while playing (default 5). @tr Çalarken en sık bu kadar saniyede bir kaydet. */
  every?: number | undefined;
}
/** What resumePosition() returns. @tr resumePosition() dönüşü. */
export interface ResumePosition extends Stoppable {
  /** The saved position of an item id (default: the current item), or null. @tr Bir öğenin kayıtlı konumu. */
  saved(id?: string): number | null;
  /** Forget an item (default: the current one). @tr Bir öğeyi unut. */
  forget(id?: string): void;
}

/**
 * Remember where each item was left (by item id, in local storage) and start there next time: podcasts and long
 * videos. Saves on pause, every few seconds while playing and when the page is left; a finished item is forgotten.
 * @tr Her öğenin kaldığı yeri hatırla ve bir dahaki sefere oradan başlat.
 */
export function resumePosition(player: MediaPlayer, opts: ResumeOptions = {}): ResumePosition {
  return owned((dispose) => {
    const min = opts.minimum ?? 10, max = opts.max ?? 200, every = (opts.every ?? 5) * 1000;
    const store = persisted<Record<string, [number, number]>>(opts.key ?? "av.resume", {});
    const idOf = (id?: string): string | null => id ?? untrack(player.item)?.id ?? untrack(player.item)?.src ?? null;
    let last = 0, restored: string | null = null;
    const write = (id: string, sec: number | null): void => {
      const all = { ...untrack(store) };
      if (sec == null) { if (!(id in all)) return; delete all[id]; }
      else {
        all[id] = [Math.round(sec * 10) / 10, Date.now()];
        const keys = Object.keys(all);
        if (keys.length > max) for (const k of keys.sort((a, b) => (all[a] as [number, number])[1] - (all[b] as [number, number])[1]).slice(0, keys.length - max)) delete all[k];
      }
      store.set(all);
    };
    const save = (): void => {
      const id = idOf();
      if (!id || restored !== id) return;
      const now = untrack(player.time), d = endOf(player);
      write(id, now < min || (d > 0 && now > d - min) ? null : now);
    };
    const restore = (): void => {
      const id = idOf();
      if (!id || restored === id) return;
      restored = id;
      const s = untrack(store)[id]?.[0], d = endOf(player);
      if (s != null && s >= min && (!d || s < d - min)) player.seek(s);
    };
    const offs = [
      player.on("item", () => { restored = null; restore(); }),
      player.on("loadedmetadata", () => { const id = idOf(); const s = id ? untrack(store)[id]?.[0] : undefined; if (s != null && Math.abs(untrack(player.time) - s) > 1 && untrack(player.time) < 1) player.seek(s); }),
      player.on("pause", save),
      player.on("seeked", () => { if (untrack(player.playing)) return; save(); }),
      player.on("timeupdate", () => { const n = Date.now(); if (n - last >= every) { last = n; save(); } }),
      player.on("ended", () => { const id = idOf(); if (id) write(id, null); }),
      on(globalThis, "pagehide", save),
    ];
    restore();
    return {
      saved: (id) => { const k = idOf(id); return k ? untrack(store)[k]?.[0] ?? null : null; },
      forget: (id) => { const k = idOf(id); if (k) write(k, null); },
      dispose() { save(); for (const off of offs) off(); dispose(); },
    };
  });
}

/** A media key action. @tr Bir ortam tuşu eylemi. */
export type MediaKeyAction =
  | "toggle" | "back" | "forward" | "backLong" | "forwardLong" | "volumeUp" | "volumeDown" | "mute" | "fullscreen"
  | "prevFrame" | "nextFrame" | "slower" | "faster" | "jump";

/** Options of mediaKeys(). @tr mediaKeys() seçenekleri. */
export interface MediaKeysOptions {
  /** Only while focus is inside this element (default: the whole page). @tr Yalnız odak bu öğenin içindeyken. */
  target?: Element | null | undefined;
  /** Change keys per action: a combo, a list, or `false` to turn it off. "jump" takes the digits 0–9 (false turns them off). @tr Eylem başına tuşları değiştir ya da kapat. */
  keys?: Partial<Record<MediaKeyAction, string | string[] | false>> | undefined;
  /** Seconds for ←/→ (default 5). @tr ←/→ için saniye. */
  step?: number | undefined;
  /** Seconds for J/L (default 10). @tr J/L için saniye. */
  longStep?: number | undefined;
  /** Volume step for ↑/↓ (default 0.05). @tr ↑/↓ için ses adımı. */
  volumeStep?: number | undefined;
  /** Frames per second for , and . (default 30). @tr , ve . için kare hızı. */
  frameRate?: number | undefined;
  /** Speeds < and > step through (default 0.25 … 4). @tr < ve > ile geçilen hızlar. */
  rates?: number[] | undefined;
  /** F: the player's fullscreen toggle (without it F is not bound). @tr F: tam ekran işlevi. */
  onFullscreen?: (() => void) | undefined;
}

const DEFAULT_KEYS: Record<Exclude<MediaKeyAction, "jump">, string[]> = {
  toggle: ["space", "k"], back: ["arrowleft"], forward: ["arrowright"], backLong: ["j"], forwardLong: ["l"],
  volumeUp: ["arrowup"], volumeDown: ["arrowdown"], mute: ["m"], fullscreen: ["f"], prevFrame: [","], nextFrame: ["."],
  slower: ["<"], faster: [">"],
};
const RATES = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 3, 4];
// controls that handle these keys themselves (a focused button takes Space, a slider takes the arrows)
const OWN_KEYS = "button,a[href],summary,select,[role=button],[role=slider],[role=listbox],[role=menu],[role=menubar],[role=tablist],[role=radiogroup],[role=grid],[role=tree],[role=spinbutton]";

/**
 * The usual player keys, through the HotkeyManager (so typing in a field is left alone, modal layers win and a help
 * screen lists them): Space / K play-pause, ← → seek 5 s, J L 10 s, ↑ ↓ volume, M mute, F fullscreen, , . a frame
 * (paused), < > speed, 0–9 jump to 0–90 %. A focused control keeps the keys it uses itself.
 * @tr Bilinen oynatıcı tuşları (HotkeyManager üzerinden).
 */
export function mediaKeys(player: MediaPlayer, opts: MediaKeysOptions = {}): Stoppable {
  return owned((dispose) => {
    const step = opts.step ?? 5, long = opts.longStep ?? 10, vstep = opts.volumeStep ?? 0.05, frame = 1 / (opts.frameRate ?? 30);
    const rates = opts.rates ?? RATES;
    const shift = (d: 1 | -1): void => {
      const r = untrack(player.rate);
      const i = d > 0 ? rates.findIndex((x) => x > r + 1e-6) : rates.findLastIndex((x) => x < r - 1e-6);
      if (i >= 0) player.setRate(rates[i] as number);
    };
    const nudge = (d: number): void => { player.pause(); player.skip(d); };
    const acts: Record<Exclude<MediaKeyAction, "jump">, [() => string, () => void]> = {
      toggle: [() => t`Play or pause`, () => void player.toggle()],
      back: [() => t`Back ${step} s`, () => player.skip(-step)],
      forward: [() => t`Forward ${step} s`, () => player.skip(step)],
      backLong: [() => t`Back ${long} s`, () => player.skip(-long)],
      forwardLong: [() => t`Forward ${long} s`, () => player.skip(long)],
      volumeUp: [() => t`Volume up`, () => player.setVolume(untrack(player.volume) + vstep)],
      volumeDown: [() => t`Volume down`, () => player.setVolume(untrack(player.volume) - vstep)],
      mute: [() => t`Mute`, () => player.setMuted(!untrack(player.muted))],
      fullscreen: [() => t`Fullscreen`, () => opts.onFullscreen?.()],
      prevFrame: [() => t`Previous frame`, () => nudge(-frame)],
      nextFrame: [() => t`Next frame`, () => nudge(frame)],
      slower: [() => t`Slower`, () => shift(-1)],
      faster: [() => t`Faster`, () => shift(1)],
    };
    const inside = (e: KeyboardEvent): boolean => {
      const el = e.target as Element | null;
      if (opts.target && !(el && opts.target.contains?.(el as Node))) return false;
      const k = e.key ?? "";
      if ((k === " " || k.startsWith("Arrow") || k === "Enter") && el?.closest?.(OWN_KEYS)) return false;
      return true;
    };
    const group = (): string => t`Media`;
    const offs: (() => void)[] = [];
    const bind = (combo: string, fn: () => void, description: () => string): void => {
      offs.push(hotkeys.bind(combo, () => fn(), { description, group, when: inside }));
    };
    for (const name of Object.keys(acts) as Exclude<MediaKeyAction, "jump">[]) {
      if (name === "fullscreen" && !opts.onFullscreen) continue;
      const k = opts.keys?.[name];
      if (k === false) continue;
      const [label, fn] = acts[name];
      for (const combo of k === undefined ? DEFAULT_KEYS[name] : Array.isArray(k) ? k : [k]) bind(combo, fn, label);
    }
    if (opts.keys?.jump !== false) for (let n = 0; n <= 9; n++) bind(String(n), () => player.seek((untrack(player.duration) * n) / 10), () => t`Jump to ${n * 10}%`);
    return { dispose() { for (const off of offs) off(); dispose(); } };
  });
}

type Session = {
  metadata: unknown; playbackState: string;
  setActionHandler(action: string, fn: ((d: { seekOffset?: number; seekTime?: number; fastSeek?: boolean }) => void) | null): void;
  setPositionState?(s?: { duration: number; playbackRate: number; position: number }): void;
};

/**
 * Show the item on the lock screen / OS media overlay and take the headset and keyboard media buttons
 * (navigator.mediaSession): metadata with the cover, play / pause / seek / previous / next, position. A no-op where
 * the browser has no Media Session.
 * @tr Öğeyi kilit ekranında göster ve kulaklık / klavye ortam tuşlarını al (Media Session).
 */
export function mediaSession(player: MediaPlayer, q?: Queue | null): Stoppable {
  const ms = (globalThis.navigator as { mediaSession?: Session } | undefined)?.mediaSession;
  if (!ms) return { dispose() {} };
  return owned((dispose) => {
    const Meta = (globalThis as { MediaMetadata?: new (m: object) => unknown }).MediaMetadata;
    effect(() => {
      const it = player.item();
      if (!it) { ms.metadata = null; return; }
      const m = { title: it.title ?? "", artist: it.artist ?? "", album: it.album ?? "", artwork: it.cover ? [{ src: it.cover, sizes: "512x512" }] : [] };
      ms.metadata = Meta ? new Meta(m) : m;
    });
    effect(() => { ms.playbackState = player.playing() ? "playing" : "paused"; });
    const position = (): void => {
      const d = untrack(player.duration);
      if (!ms.setPositionState || !d || untrack(player.live)) return;
      try { ms.setPositionState({ duration: d, playbackRate: untrack(player.rate), position: clamp(untrack(player.time), 0, d) }); } catch { /* old browsers */ }
    };
    const handlers: Record<string, (d: { seekOffset?: number; seekTime?: number }) => void> = {
      play: () => void player.play(),
      pause: () => player.pause(),
      stop: () => { player.pause(); player.seek(0); },
      seekbackward: (d) => player.skip(-(d.seekOffset ?? 10)),
      seekforward: (d) => player.skip(d.seekOffset ?? 10),
      seekto: (d) => { if (d.seekTime != null) player.seek(d.seekTime); },
    };
    if (q) {
      handlers["previoustrack"] = () => { if (untrack(player.time) > 3) player.seek(untrack(q.current)?.start ?? 0); else q.prev(); };
      handlers["nexttrack"] = () => { q.next(); };
    }
    const set = (fn: ((name: string) => ((d: object) => void) | null)): void => {
      for (const name of Object.keys(handlers)) try { ms.setActionHandler(name, fn(name)); } catch { /* action not supported */ }
    };
    set((n) => handlers[n] as (d: object) => void);
    const offs = ["loadedmetadata", "seeked", "ratechange", "play", "pause", "item"].map((e) => player.on(e, position));
    return {
      dispose() {
        for (const off of offs) off();
        set(() => null);
        ms.metadata = null;
        dispose();
      },
    };
  });
}
