// Playlist (march/player): the queue of a music or podcast player. Rows (cover, title, artist, length) over a Queue
// (march/av), or a plain list with bind:items / bind:index. The playing row has equalizer bars and a thin progress line
// with the A-B markers; drag a row (or Alt+↑/↓) to reorder, swipe it away on touch or press Delete (an Undo toast
// follows). The header holds shuffle, repeat off / all / one, the A-B loop, spaced repeat (each item / each line n×),
// a sleep timer, crossfade (length and curve) and gapless. "Up next" and a collapsed "Played" section; long lists are
// virtualized. Every text, icon and part is replaceable; motion={false} keeps it still.
import "./playlist.css";
import { signal, computed, effect, untrack, batch, createRoot, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { For } from "../../../dom/for.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, setStyle, later, type MaybeFn, type ClassProp, type Handler } from "../../../ui/util.ts";
import { model } from "../../../forms/util.ts";
import { locked } from "../../../ui/behave.ts";
import { roving } from "../../../ui/focus.ts";
import { hasPart, ownIcon, ownPart } from "../../../ui/parts.ts";
import { defineIcon } from "../../../icons/svg.ts";
import { repeat as repeatIcon } from "../../../icons/glyphs/repeat.ts";
import { moon } from "../../../icons/glyphs/moon.ts";
import { trash } from "../../../icons/glyphs/trash.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { flip } from "../../../motion/flip.ts";
import { pointerDrag } from "../../../behaviors/drag/index.ts";
import { swipeable } from "../../../behaviors/swipe/index.ts";
import { announce } from "../../../managers/announcer/index.ts";
import { connectQueue, formatTime, repeatEach as repeatCues, type MediaPlayerHandle } from "../../../av/index.ts";
import type { FadeCurve, SleepTimer } from "../../../av/playback.ts";
import type { MediaItem, MediaPlayer, Queue, RepeatMode } from "../../../av/types.ts";
import type { Cue } from "../../../captions/model.ts";
import { ListRow } from "../../data/list-row/index.ts";
import { VirtualList, type VirtualListApi } from "../../data/virtual-list/index.ts";
import { Avatar } from "../../social/avatar/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Menu, type MenuItem } from "../../actions/menu/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { RowTools } from "../../forms/row-tools/index.ts";
import { Empty } from "../../feedback/empty/index.ts";
import { Disclosure } from "../../layout/disclosure/index.ts";
import { SectionLabel } from "../../typography/section-label/index.ts";
import { toast } from "../../overlays/toast/index.ts";
import tr from "./tr.ts";
import { clamp } from "../../../core/util.ts";

messages("tr", tr);

const shuffleIcon = /* @__PURE__ */ defineIcon("shuffle", ["M16 3h5v5", "M4 20 21 3", "M21 16v5h-5", "M15 15l6 6", "M4 4l5 5"]);
const crossfadeIcon = /* @__PURE__ */ defineIcon("crossfade", ["M3 18c6 0 12-12 18-12", "M3 6c6 0 12 12 18 12"]);
const gaplessIcon = /* @__PURE__ */ defineIcon("gapless", ["M3 8h18v8H3z", "M12 8v8"]);
const spacedIcon = /* @__PURE__ */ defineIcon("spaced-repeat", ["M4 7h10", "M4 12h7", "M4 17h10", "M17 9a3 3 0 1 1 0 6", "M17 9l-1.5-1.5", "M17 9l-1.5 1.5"]);

/** A header control. @tr Başlıktaki bir denetim. */
export type PlaylistControl = "shuffle" | "repeat" | "ab" | "spaced" | "sleep" | "crossfade" | "gapless";
const CONTROLS: readonly PlaylistControl[] = ["shuffle", "repeat", "ab", "spaced", "sleep", "crossfade", "gapless"];

/** What a row slot and the header slot get. @tr Satır ve başlık yuvalarının aldığı. */
export interface PlaylistRowContext {
  /** Index of the item in `items`. @tr Öğenin `items` içindeki sırası. */
  index: () => number;
  /** The playing (current) item. @tr Çalan (güncel) öğe. */
  current: () => boolean;
  /** Current and the player plays. @tr Güncel ve oynatıcı çalıyor. */
  playing: () => boolean;
  /** Play this row. @tr Bu satırı çal. */
  play(): void;
  /** Remove this row (with the Undo toast). @tr Bu satırı kaldır (Geri al bildirimiyle). */
  remove(): void;
}
/** The playlist's handle (header slot, `onReady`). @tr Listenin tutamacı (başlık yuvası, `onReady`). */
export interface PlaylistApi {
  readonly items: () => MediaItem[];
  /** Index of the current item (-1: none). @tr Güncel öğenin sırası. */
  readonly index: () => number;
  readonly playing: () => boolean;
  /** Total length of the items with a known length (s). @tr Süresi bilinen öğelerin toplamı (sn). */
  readonly total: () => number;
  readonly shuffle: () => boolean;
  readonly repeat: () => RepeatMode;
  play(index: number): void;
  remove(index: number): void;
  move(from: number, to: number): void;
  setShuffle(on: boolean): void;
  setRepeat(mode: RepeatMode): void;
}

/** Own texts (each default is translated). @tr Kendi metinleriniz (her varsayılan çevrilir). */
export interface PlaylistLabels {
  title?: string | undefined; upNext?: string | undefined; played?: string | undefined; empty?: string | undefined;
  shuffle?: string | undefined; repeatOff?: string | undefined; repeatAll?: string | undefined; repeatOne?: string | undefined;
  abA?: string | undefined; abB?: string | undefined; abClear?: string | undefined;
  spaced?: string | undefined; eachItem?: string | undefined; eachLine?: string | undefined; off?: string | undefined;
  sleep?: string | undefined; endOfTrack?: string | undefined; sleepOff?: string | undefined;
  crossfade?: string | undefined; gapless?: string | undefined; undo?: string | undefined; playing?: string | undefined;
  /** `(title) => "Removed …"`. @tr `(başlık) => "… kaldırıldı"`. */
  removed?: ((title: string) => string) | undefined;
  /** `(title, position, count) => "… moved to …"` (read aloud). @tr `(başlık, sıra, sayı) => "… taşındı"` (sesli okunur). */
  moved?: ((title: string, position: number, count: number) => string) | undefined;
  /** `(title) => "Remove …"`. @tr `(başlık) => "… kaldır"`. */
  remove?: ((title: string) => string) | undefined;
  /** `(count) => "12 items"`. @tr `(sayı) => "12 öğe"`. */
  count?: ((count: number) => string) | undefined;
}
/** Own icons: an icon, a node, `() => node` or `false` each. @tr Kendi ikonlarınız: her biri ikon, düğüm, `() => node` ya da `false`. */
export interface PlaylistIcons { shuffle?: unknown; repeat?: unknown; spaced?: unknown; sleep?: unknown; crossfade?: unknown; gapless?: unknown; swipe?: unknown }

export interface PlaylistProps {
  /** The queue to show and drive (march/av `queue()`). @tr Gösterilecek ve sürülecek sıra (march/av `queue()`). */
  queue?: Queue | undefined;
  /** The player: progress line, equalizer, A-B loop, sleep timer, crossfade, gapless, play on Enter. @tr Oynatıcı: ilerleme çizgisi, ekolayzer, A-B döngüsü, uyku zamanlayıcısı, geçiş, boşluksuz, Enter ile çalma. */
  player?: MediaPlayer | undefined;
  /** A plain list instead of a queue; `bind:items` writes reorders and removals back. @tr Sıra yerine düz bir liste; `bind:items` sıralama ve kaldırmaları geri yazar. */
  items?: MaybeFn<readonly MediaItem[] | undefined>;
  /** Index of the playing item in a plain list; `bind:index`. @tr Düz listede çalan öğenin sırası; `bind:index`. */
  index?: MaybeFn<number | undefined>;
  /** Plain list without a player: the current item plays (equalizer moves). @tr Oynatıcısız düz liste: güncel öğe çalıyor (ekolayzer oynar). */
  playing?: MaybeFn<boolean | undefined>;
  /** Shuffle in a plain list (`bind:shuffle`; with a queue the queue's). @tr Düz listede karıştırma (`bind:shuffle`; sırada sıranınki). */
  shuffle?: MaybeFn<boolean | undefined>;
  /** Repeat mode in a plain list (`bind:repeat`; with a queue the queue's). @tr Düz listede tekrar kipi (`bind:repeat`; sırada sıranınki). */
  repeat?: MaybeFn<RepeatMode | undefined>;
  /** Crossfade length in seconds, 0 = off (`bind:crossfade`); needs a queue and a mediaPlayer(). @tr Geçiş süresi (sn), 0 = kapalı (`bind:crossfade`); sıra ve mediaPlayer() gerekir. */
  crossfade?: MaybeFn<number | undefined>;
  /** Shape of the crossfade: linear, equal-power (default), s-curve, exp (`bind:curve`). @tr Geçişin biçimi: linear, equal-power (varsayılan), s-curve, exp (`bind:curve`). */
  curve?: MaybeFn<FadeCurve | undefined>;
  /** Gapless playback (`bind:gapless`; crossfade wins when both are on). @tr Boşluksuz çalma (`bind:gapless`; ikisi açıksa geçiş kazanır). */
  gapless?: MaybeFn<boolean | undefined>;
  /** Spaced repeat: each item plays this many times before the next (1 = off; `bind:repeatEach`). @tr Aralıklı tekrar: her öğe sonrakine geçmeden bu kadar çalar (1 = kapalı; `bind:repeatEach`). */
  repeatEach?: MaybeFn<number | undefined>;
  /** Lines (captions / lyrics cues) for "each line n×" (march/av repeatEach). @tr "Her satır n×" için satırlar (altyazı / söz ipuçları; march/av repeatEach). */
  cues?: MaybeFn<readonly Cue[] | undefined>;
  /** How many times each cue line plays (1 = off; `bind:repeatCount`). @tr Her satırın kaç kez çalacağı (1 = kapalı; `bind:repeatCount`). */
  repeatCount?: MaybeFn<number | undefined>;
  /** Pause between line repeats in seconds. @tr Satır tekrarları arasındaki duraklama (sn). */
  repeatGap?: number | undefined;
  /** Choices of the spaced repeat menu (default 2, 3, 5). @tr Aralıklı tekrar menüsünün seçenekleri (varsayılan 2, 3, 5). */
  repeatOptions?: readonly number[] | undefined;
  /** Sleep timer choices in minutes (default 5, 15, 30, 60; "end of track" is always there). @tr Uyku zamanlayıcısı seçenekleri, dakika (varsayılan 5, 15, 30, 60; "parça bitince" hep var). */
  sleepOptions?: readonly number[] | undefined;
  /** Crossfade choices in seconds (default 0, 3, 6, 12). @tr Geçiş seçenekleri, saniye (varsayılan 0, 3, 6, 12). */
  crossfadeOptions?: readonly number[] | undefined;
  /** Connect the queue to the player (default true): ended → next, repeat, crossfade, gapless. `false` when a player connects it already. @tr Sırayı oynatıcıya bağla (varsayılan true): biten → sonraki, tekrar, geçiş, boşluksuz. Oynatıcı zaten bağlıyorsa `false`. */
  connect?: boolean | undefined;
  /** Which header controls show: true (default: every one that can work), false, or a list. @tr Hangi başlık denetimleri görünür: true (varsayılan: çalışabilen her biri), false ya da bir liste. */
  controls?: MaybeFn<boolean | readonly PlaylistControl[] | undefined>;
  /** "Up next" and a collapsed "Played" section (default true). @tr "Sıradakiler" ve kapalı bir "Çalınanlar" bölümü (varsayılan true). */
  sections?: MaybeFn<boolean | undefined>;
  /** The "Played" section starts open. @tr "Çalınanlar" bölümü açık başlar. */
  playedOpen?: boolean | undefined;
  /** Virtualize a section longer than this (default 200); `false` never. @tr Bundan uzun bir bölümü sanallaştır (varsayılan 200); `false` asla. */
  virtualize?: number | false | undefined;
  /** Row height guess for virtualized lists (px, default 60). @tr Sanal listeler için satır yüksekliği tahmini (px, varsayılan 60). */
  estimate?: number | undefined;
  /** Scroll the current row into view when it changes (default true). @tr Güncel satır değişince görünür alana kaydır (varsayılan true). */
  follow?: boolean | undefined;
  /** The Undo toast after a removal (default true). @tr Kaldırmadan sonraki Geri al bildirimi (varsayılan true). */
  undo?: boolean | undefined;
  /** The header: false, your own node, or `(api) => node`. @tr Başlık: false, kendi düğümünüz ya da `(api) => node`. */
  header?: unknown;
  /** Extra controls at the end of the header row. @tr Başlık satırının sonunda ek denetimler. */
  actions?: unknown;
  /** Title of the list (default "Queue"); `false` leaves it out. @tr Listenin başlığı (varsayılan "Sıra"); `false` çıkarır. */
  title?: MaybeFn<string | false | undefined>;
  /** The count and total line: false, or `(count, seconds) => node`. @tr Sayı ve toplam süre satırı: false ya da `(sayı, saniye) => node`. */
  summary?: false | ((count: number, seconds: number) => unknown) | undefined;
  /** Your own row content: `(item, ctx) => node` (drag, keys, swipe and the progress line stay). @tr Kendi satır içeriğiniz: `(item, ctx) => node` (sürükleme, tuşlar, kaydırma ve ilerleme çizgisi kalır). */
  row?: ((item: MediaItem, ctx: PlaylistRowContext) => unknown) | undefined;
  /** The cover thumb: true (default: Avatar with the cover or initials), false, or `(item) => node`. @tr Kapak küçüğü: true (varsayılan: kapaklı ya da baş harfli Avatar), false ya da `(item) => node`. */
  cover?: boolean | ((item: MediaItem) => unknown) | undefined;
  /** The equalizer bars of the playing row: true (default), false or your own node. @tr Çalan satırın ekolayzer çubukları: true (varsayılan), false ya da kendi düğümünüz. */
  equalizer?: unknown;
  /** The thin progress line under the playing row (default true). @tr Çalan satırın altındaki ince ilerleme çizgisi (varsayılan true). */
  progress?: boolean | undefined;
  /** Row tools: true (default: drag grip and remove), false, or a list ("drag", "remove"). @tr Satır araçları: true (varsayılan: sürükleme tutamağı ve kaldır), false ya da liste ("drag", "remove"). */
  tools?: boolean | readonly ("drag" | "remove")[] | undefined;
  /** Swipe a row sideways to remove it on touch (default true). @tr Dokunmatikte satırı yana kaydırarak kaldır (varsayılan true). */
  swipe?: boolean | undefined;
  /** Shown when the list is empty: your own node, or false (default: an Empty state). @tr Liste boşken gösterilen: kendi düğümünüz ya da false (varsayılan: bir Empty durumu). */
  empty?: unknown;
  /** Own texts. @tr Kendi metinleriniz. */
  labels?: PlaylistLabels | undefined;
  /** Own icons. @tr Kendi ikonlarınız. */
  icons?: PlaylistIcons | undefined;
  /** false: no reorder slide, no equalizer motion, no icon turns (reduced motion does the same). @tr false: sıralama kayması, ekolayzer hareketi, ikon dönüşü yok (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | undefined>;
  /** Called when a row is played (click, Enter). @tr Bir satır çalınınca çağrılır (tıklama, Enter). */
  onPlay?: Handler<[item: MediaItem, index: number]> | undefined;
  /** Called after a row is removed. @tr Bir satır kaldırılınca çağrılır. */
  onRemove?: Handler<[item: MediaItem, index: number]> | undefined;
  /** Called after a row moved (indexes into items). @tr Bir satır taşınınca çağrılır (items içindeki sıralar). */
  onReorder?: Handler<[from: number, to: number]> | undefined;
  /** Receives the playlist's handle once. @tr Listenin tutamacını bir kez alır. */
  onReady?: Handler<[api: PlaylistApi]> | undefined;
  /** Read only: no reorder, no remove. @tr Salt okunur: sıralama ve kaldırma yok. */
  readonly?: boolean | undefined;
  /** Nothing can be pressed. @tr Hiçbir şeye basılamaz. */
  disabled?: boolean | undefined;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

type Section = "next" | "played";
const fileName = (src: string): string => decodeURIComponent(String(src ?? "").split(/[?#]/)[0]!.split("/").pop() ?? "") || String(src ?? "");
/** The title a row shows: the item's title, else its file name. @tr Satırın gösterdiği başlık. */
export const itemTitle = (it: MediaItem): string => it.title || fileName(it.src);
const CURVES: readonly FadeCurve[] = ["linear", "equal-power", "s-curve", "exp"];

/**
 * `<Playlist queue={q} player={player} />`, `<Playlist bind:items={$list} bind:index={$i} />`,
 * `<Playlist queue={q} player={player} controls={["shuffle", "repeat"]} row={(it) => <MyRow item={it} />} />`.
 */
export function Playlist(props: PlaylistProps): Element {
  const q = props.queue ?? null;
  const player = props.player ?? null;
  const L = (): PlaylistLabels => props.labels ?? {};
  const motionOff = (): boolean => still(props.motion);

  // ---- the source: a Queue, or a plain list (bind:items / bind:index)
  const ownItems = signal<MediaItem[] | null>(null);
  effect(() => { val(props.items); untrack(() => ownItems.set(null)); });
  const [plainIndex, setPlainIndex] = model<number>(props, -1, "index");
  const [plainShuffle, setPlainShuffle] = model<boolean>(props, false, "shuffle");
  const [plainRepeat, setPlainRepeat] = model<RepeatMode>(props, "off", "repeat");
  const items = computed<MediaItem[]>(() => (q ? q.items() : ownItems() ?? [...(val(props.items) ?? [])]));
  const index = computed(() => (q ? q.index() : Math.min(plainIndex(), items().length - 1)));
  const order = computed(() => (q ? q.order() : items().map((_, i) => i)));
  const shuffled = (): boolean => (q ? q.shuffle() : plainShuffle());
  const repeatMode = (): RepeatMode => (q ? q.repeat() : plainRepeat());
  const setShuffle = (on: boolean): void => { if (q) q.setShuffle(on); else setPlainShuffle(on); };
  const setRepeat = (m: RepeatMode): void => { if (q) q.setRepeat(m); else setPlainRepeat(m); };
  const currentItem = computed(() => items()[index()] ?? null);
  const playing = computed(() => (player ? player.playing() : !!val(props.playing)));
  const total = computed(() => items().reduce((s, it) => s + (Number.isFinite(it.duration) ? (it.duration as number) : 0), 0));
  const idx = (it: MediaItem): number => untrack(items).indexOf(it);

  // plain list writes: a copy, written back through bind:items; the current item keeps its place in bind:index
  const commit = (next: MediaItem[], keep: MediaItem | null): void => {
    batch(() => {
      ownItems.set(next);
      (props as { setItems?: (v: MediaItem[]) => void }).setItems?.(next);
      if (keep) setPlainIndex(next.indexOf(keep));
    });
  };
  const move = (from: number, to: number): void => {
    if (from === to) return;
    if (q) q.move(from, to);
    else { const l = [...untrack(items)]; const [it] = l.splice(from, 1); if (!it) return; l.splice(to, 0, it); commit(l, untrack(currentItem)); }
    props.onReorder?.(from, to);
  };
  const removeAt = (i: number): void => {
    const it = untrack(items)[i];
    if (!it || locked(props)) return;
    const wasCur = untrack(index) === i;
    if (q) q.remove(i);
    else {
      const l = untrack(items).filter((_, j) => j !== i), cur = untrack(currentItem);
      if (wasCur) commit(l, l[Math.min(i, l.length - 1)] ?? null); else commit(l, cur);
    }
    props.onRemove?.(it, i);
    if (props.undo !== false) {
      const title = itemTitle(it);
      toast(L().removed?.(title) ?? t`Removed ${title}`, { action: { label: L().undo ?? t`Undo`, run: () => {
        if (q) q.add(it, Math.min(i, untrack(items).length));
        else { const l = [...untrack(items)]; l.splice(Math.min(i, l.length), 0, it); commit(l, untrack(currentItem)); }
      } } });
    }
  };
  const playAt = (i: number): void => {
    if (props.disabled) return;
    const it = untrack(items)[i];
    if (!it) return;
    if (i === untrack(index) && player) { void player.toggle(); props.onPlay?.(it, i); return; }
    if (q) q.goto(i); else setPlainIndex(i);
    if (player) { if (!linked) player.load(it); void player.play(); }
    props.onPlay?.(it, i);
  };

  // ---- queue ↔ player: connectQueue, or gapless / crossfade from march/av/playback (loaded when turned on)
  const [fadeSec, setFadeSec] = model<number>(props, 0, "crossfade");
  const [curve, setCurve] = model<FadeCurve>(props, "equal-power", "curve");
  const [gaplessOn, setGapless] = model<boolean>(props, false, "gapless");
  const [eachN, setEachN] = model<number>(props, 1, "repeatEach");
  const [lineN, setLineN] = model<number>(props, 1, "repeatCount");
  const handle = player && typeof (player as Partial<MediaPlayerHandle>).attenuate === "function" ? (player as MediaPlayerHandle) : null;
  const playback = (): Promise<typeof import("../../../av/playback.ts")> => import("../../../av/playback.ts");
  let link: { dispose(): void } | null = null, gen = 0, alive = true, linked = false;
  if (q && player && props.connect !== false) {
    linked = true;
    effect(() => {
      const fade = fadeSec(), c = curve(), gl = gaplessOn();
      untrack(() => {
        const my = ++gen;
        const swap = (next: { dispose(): void }): void => { link?.dispose(); link = next; };
        if (!link) swap(createRoot(() => connectQueue(player, q)));
        if (handle && (fade > 0 || gl)) {
          void playback().then((m) => { if (my === gen && alive) swap(createRoot(() => (fade > 0 ? m.crossfade(handle, q, { duration: fade, curve: c }) : m.gapless(handle, q)))); });
        } else if (my > 1) swap(createRoot(() => connectQueue(player, q)));
      });
    });
  }
  onCleanup(() => { alive = false; link?.dispose(); sleep.peek()?.dispose(); });

  // ---- spaced repeat: each item n× (the time nears the end → back to the start), each cue line n× (march/av repeatEach)
  const plays = signal(1);
  if (player) {
    let last: MediaItem | null = null;
    effect(() => { const it = player.item(); untrack(() => { if (it !== last) { last = it; plays.set(1); } }); });
    effect(() => {
      const n = eachN(), now = player.time();
      if (n < 2) return;
      untrack(() => {
        const it = player.item(), end = it?.end ?? player.duration();
        if (!end || now < end - 0.3 || plays() >= n) return;
        plays.update((x) => x + 1);
        player.seek(it?.start ?? 0);
      });
    });
    effect(() => {
      const n = lineN(), cues = val(props.cues);
      if (n < 2 || !cues?.length) return;
      untrack(() => repeatCues(player, cues as Cue[], n, { gap: props.repeatGap ?? 0 }));
    });
  }

  // ---- sleep timer (march/av/playback, loaded on first use)
  const sleep = signal<SleepTimer | null>(null);
  const setSleep = (minutes: number | "end" | null): void => {
    sleep.peek()?.dispose();
    sleep.set(null);
    if (minutes == null || !handle) return;
    void playback().then((m) => { if (alive) sleep.set(createRoot(() => m.sleepTimer(handle, minutes === "end" ? { endOfItem: true } : { minutes }))); });
  };
  const sleepLeft = (): number | null => { const s = sleep(); return s && s.active() ? s.remaining() : null; };

  // ---- drag to reorder: the rows show the order the drop would make (FLIP slides them); the queue moves on drop
  const drag = signal<{ sec: Section; from: number; to: number } | null>(null);
  const pos = computed(() => order().indexOf(index()));
  const useSections = (): boolean => val(props.sections) !== false && pos() >= 0;
  const base = (sec: Section): MediaItem[] => {
    const l = items(), o = order().map((i) => l[i] as MediaItem);
    if (!useSections()) return sec === "next" ? o : [];
    return sec === "next" ? o.slice(pos()) : o.slice(0, pos());
  };
  const lists = { next: computed(() => shown("next")), played: computed(() => shown("played")) };
  function shown(sec: Section): MediaItem[] {
    const l = base(sec), d = drag();
    if (!d || d.sec !== sec) return l;
    const c = [...l]; const [x] = c.splice(d.from, 1); c.splice(d.to, 0, x as MediaItem); return c;
  }
  const rowEls = new WeakMap<MediaItem, HTMLElement>();
  let root!: HTMLElement;
  const allRows = (): HTMLElement[] => Array.from(root?.querySelectorAll<HTMLElement>("[data-m-row]") ?? []).filter((r) => !r.closest("details:not([open])"));
  const withFlip = (fn: () => void): void => {
    if (motionOff() || !root) { fn(); return; }
    flip(allRows(), fn, { enter: false, duration: 220, easing: "easeOutCubic" });
  };
  const canEdit = (): boolean => !locked(props) && !shuffled();
  const grab = (e: PointerEvent, item: MediaItem, sec: Section): void => {
    if (e.button !== 0 || !canEdit()) return;
    const list = untrack(lists[sec]), from = list.indexOf(item);
    const box = (e.target as Element).closest<HTMLElement>("[data-m-rows]");
    if (from < 0 || list.length < 2 || !box) return;
    e.preventDefault();
    pointerDrag(e, {
      threshold: 2, scroll: box.closest<HTMLElement>(".m-vlist") ?? box,
      onStart: () => drag.set({ sec, from, to: from }),
      onMove: (p) => {
        const d = untrack(drag);
        if (!d) return;
        // the new place: the rows above the pointer (rendered rows; a virtual window starts at its first position)
        let first = Infinity, n = 0;
        for (const r of Array.from(box.querySelectorAll<HTMLElement>("[data-m-row]"))) {
          if (r === rowEls.get(item)) continue;
          first = Math.min(first, Number(r.dataset.pos));
          const b = r.getBoundingClientRect();
          if (p.clientY > b.top + b.height / 2) n++;
        }
        if (Number.isFinite(first)) n += first - (d.to < first ? 1 : 0);
        n = clamp(n, 0, list.length - 1);
        if (n !== d.to) withFlip(() => drag.set({ ...d, to: n }));
      },
      onEnd: (_p, cancelled) => {
        const d = untrack(drag), l = untrack(() => base(sec));
        if (cancelled || !d || d.to === d.from) { withFlip(() => drag.set(null)); return; }
        batch(() => { drag.set(null); move(idx(l[d.from] as MediaItem), idx(l[d.to] as MediaItem)); });
        say(item);
      },
    });
  };
  const say = (item: MediaItem): void => {
    const p = untrack(order).indexOf(idx(item)) + 1, n = untrack(items).length, title = itemTitle(item);
    announce(L().moved?.(title, p, n) ?? t`${title} moved to position ${p} of ${n}`);
  };
  // Alt+↑/↓: one place up / down in play order
  const moveBy = (item: MediaItem, d: -1 | 1): void => {
    if (!canEdit()) return;
    const o = untrack(order), at = o.indexOf(idx(item)), other = o[at + d];
    if (other == null || at < 0) return;
    withFlip(() => move(idx(item), other));
    say(item);
    queueMicrotask(() => rowEls.get(item)?.focus());
  };

  // ---- roving focus among the rows
  const focusItem = signal<MediaItem | null>(null);
  const tabStop = (it: MediaItem): boolean => { const f = focusItem(); return f && items().includes(f) ? f === it : (currentItem() ?? lists.next()[0]) === it; };
  const apis: Partial<Record<Section, VirtualListApi>> = {};
  const onKey = (e: KeyboardEvent): void => {
    const row = e.target as HTMLElement;
    if (!row.hasAttribute?.("data-m-row")) return;
    const item = rowItem.get(row);
    if (!item) return;
    if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) { e.preventDefault(); moveBy(item, e.key === "ArrowUp" ? -1 : 1); return; }
    if (e.key === "Enter") { e.preventDefault(); playAt(idx(item)); return; }
    if (e.key === "Delete" || e.key === "Backspace") {
      if (!hasPart(tools, "remove") || locked(props)) return;
      e.preventDefault();
      const rows = allRows(), at = rows.indexOf(row), next = rows[at + 1] ?? rows[at - 1];
      const nextItem = next ? rowItem.get(next) : null;
      removeAt(idx(item));
      if (nextItem) { focusItem.set(nextItem); queueMicrotask(() => rowEls.get(nextItem)?.focus()); }
      return;
    }
    // a virtual section: Home / End bring the far row into the window first
    const sec = row.dataset.sec as Section, api = apis[sec];
    if (api && (e.key === "Home" || e.key === "End")) {
      e.preventDefault();
      const l = untrack(lists[sec]), target = l[e.key === "Home" ? 0 : l.length - 1];
      api.scrollToIndex(e.key === "Home" ? 0 : l.length - 1);
      if (target) later(() => rowEls.get(target)?.focus(), 60);
      return;
    }
    roving(e, allRows(), { wrap: false });
  };
  const rowItem = new WeakMap<HTMLElement, MediaItem>();

  // ---- the current row follows into view
  if (props.follow !== false) {
    let first = true;
    effect(() => {
      const it = currentItem();
      if (first) { first = false; return; }
      if (!it) return;
      untrack(() => queueMicrotask(() => {
        const sec: Section = lists.next().includes(it) ? "next" : "played", api = apis[sec];
        if (api) api.scrollToIndex(lists[sec]().indexOf(it));
        else rowEls.get(it)?.scrollIntoView?.({ block: "nearest", behavior: motionOff() ? "auto" : "smooth" });
      }));
    });
  }

  // ---- parts
  const tools = props.tools ?? true;
  const equalizer = (): unknown => {
    if (props.equalizer === false) return null;
    if (props.equalizer != null && props.equalizer !== true) return h("span", { class: "m-pl-eq m-pl-eq-own", "aria-hidden": "true" }, ownPart(props.equalizer, () => null));
    const bars = [0, 1, 2, 3].map(() => h("span", { class: "m-pl-eq-bar" }) as HTMLElement);
    let runs: { cancel(): void }[] = [];
    effect(() => {
      const on = playing() && !motionOff();
      untrack(() => {
        for (const r of runs) r.cancel();
        runs = on ? bars.map((b, i) => play(b, [{ transform: "scaleY(.25)" }, { transform: "scaleY(1)" }], { duration: 360 + i * 110, delay: i * 70, iterations: Infinity, direction: "alternate", easing: "inOut", fill: "none" })) : [];
      });
    });
    onCleanup(() => { for (const r of runs) r.cancel(); });
    return h("span", { class: () => cx("m-pl-eq", playing() && "is-on"), "aria-hidden": "true" }, bars);
  };
  const thumb = (it: MediaItem, current: () => boolean): unknown => {
    if (props.cover === false) return null;
    const own = typeof props.cover === "function" ? props.cover(it) : h(Avatar, { src: it.cover, name: itemTitle(it), shape: "square", size: "md", decorative: true });
    return h("span", { class: "m-pl-thumb" }, own, () => (current() ? equalizer() : null));
  };
  const progressLine = (current: () => boolean): unknown => {
    if (props.progress === false || !player) return null;
    return () => {
      if (!current()) return null;
      const fill = h("span", { class: "m-pl-progress-fill" }) as HTMLElement;
      effect(() => { const d = player.duration(), now = player.time(); setStyle(fill, { transform: `scaleX(${d > 0 ? Math.min(1, Math.max(0, now / d)) : 0})` }); });
      const mark = (k: "a" | "b"): unknown => () => {
        const lp = player.loop(), d = player.duration(), x = lp?.[k];
        if (x == null || !(d > 0)) return null;
        const m = h("span", { class: `m-pl-mark m-pl-mark-${k}`, "aria-hidden": "true" }, k.toUpperCase()) as HTMLElement;
        setStyle(m, { "inset-inline-start": `${(Math.min(1, x / d) * 100).toFixed(2)}%` });
        return m;
      };
      return h("span", { class: "m-pl-progress", "aria-hidden": "true" }, fill, mark("a"), mark("b"));
    };
  };

  // ---- one row
  const rowView = (item: () => MediaItem, sec: Section, virtual: boolean): Element => {
    const it = untrack(item);
    const current = (): boolean => currentItem() === item();
    const ctx: PlaylistRowContext = {
      index: () => items().indexOf(item()), current, playing: () => current() && playing(),
      play: () => playAt(idx(item())), remove: () => removeAt(idx(item())),
    };
    const title = (): string => itemTitle(item());
    const length = (): string => {
      const x = item(), d = x.duration ?? (current() && player ? player.duration() : 0);
      return d ? formatTime(d) : "";
    };
    const count = (): string | null => (current() && player && eachN() > 1 ? `${plays()}/${eachN()}` : null);
    const toolList = (): ("drag" | "remove")[] => (tools === false || locked(props) ? [] : (tools === true ? ["drag", "remove"] as const : tools).filter((a) => a !== "drag" || !shuffled()));
    const content = props.row ? props.row(it, ctx) : h(ListRow, {
      as: "div", class: "m-pl-item",
      lead: thumb(it, current),
      title, sub: () => item().artist ?? "",
      trail: () => h("span", { class: "m-pl-trail" }, count() ? h(Badge, { size: "xs", tone: "primary" }, count()) : null, h("span", { class: "m-pl-time" }, length())),
    });
    const toolsEl = () => (toolList().length ? h(RowTools, {
      actions: toolList(), size: "sm", class: "m-pl-tools",
      labels: { remove: L().remove?.(title()) ?? t`Remove ${title()}` },
      onGrab: (e: PointerEvent) => grab(e, item(), sec), onRemove: () => removeAt(idx(item())),
    }) : null);
    const inner = h("div", { class: "m-pl-row-in" }, content, toolsEl, progressLine(current)) as HTMLElement;
    const back = props.swipe === false ? null : h("span", { class: "m-pl-swipe", "aria-hidden": "true" }, ownIcon(props.icons?.swipe, trash));
    const el = h("div", {
      class: () => cx("m-pl-row", current() && "is-current", current() && playing() && "is-playing", drag()?.sec === sec && lists[sec]()[drag()!.to] === item() && "is-dragging"),
      role: virtual ? undefined : "listitem", "data-m-row": "", "data-sec": sec,
      "data-pos": () => String(lists[sec]().indexOf(item())),
      "aria-current": () => (current() ? "true" : null),
      "aria-label": () => (current() && playing() ? `${title()}, ${L().playing ?? t`Playing`}` : null),
      tabindex: () => (tabStop(item()) ? 0 : -1),
      onFocusIn: (e: FocusEvent) => { if (e.target === el) focusItem.set(item()); },
      onClick: (e: MouseEvent) => { if ((e.target as Element).closest?.(".m-pl-tools, button, a")) return; playAt(idx(item())); },
    }, back, inner) as HTMLElement;
    rowEls.set(it, el);
    rowItem.set(el, it);
    // swipe sideways (touch / pen) to remove: the row follows the finger, past 40% (or a fling) it leaves
    if (props.swipe !== false) {
      const off = swipeable(el, {
        axis: "x",
        onPress: (e) => e.pointerType !== "mouse" && hasPart(tools, "remove") && !locked(props),
        onMove: (p) => { setStyle(inner, { transform: `translateX(${p.dx}px)` }); el.classList.toggle("is-swiping", true); },
        onEnd: (p, cancelled) => {
          const w = el.offsetWidth || 320, gone = !cancelled && (Math.abs(p.dx) > w * 0.4 || Math.abs(p.vx) > 0.8);
          const done = (): void => { setStyle(inner, { transform: null }); el.classList.remove("is-swiping"); };
          if (!gone) { if (motionOff()) done(); else void play(inner, [{ transform: `translateX(${p.dx}px)` }, { transform: "translateX(0px)" }], { duration: 220, easing: "out", fill: "none" }).finished.then(done); return; }
          const out = (): void => { done(); removeAt(idx(item())); };
          if (motionOff()) out(); else void play(inner, [{ transform: `translateX(${p.dx}px)`, opacity: 1 }, { transform: `translateX(${Math.sign(p.dx || 1) * w}px)`, opacity: 0 }], { duration: 180, easing: "in" }).finished.then(out);
        },
      });
      onCleanup(off);
    }
    return el;
  };

  // ---- a section: a list of rows (For), or a VirtualList when it is long
  const listView = (sec: Section, label: () => string): (() => unknown) => () => {
    if (big[sec]()) {
      return untrack(() => h("div", { class: "m-pl-rows m-pl-rows-virtual", "data-m-rows": "" }, h(VirtualList, {
        items: lists[sec], key: (x: MediaItem) => keyOf(x), estimate: props.estimate ?? 60, label, class: "m-pl-vlist",
        api: (a: VirtualListApi) => { apis[sec] = a; },
        render: (x: () => MediaItem) => rowView(x, sec, true),
      })));
    }
    delete apis[sec];
    return untrack(() => h("div", { class: "m-pl-rows", role: "list", "aria-label": label, "data-m-rows": "" },
      h(For, { each: lists[sec], children: (x: () => MediaItem) => rowView(x, sec, false) })));
  };
  const limit = (): number => (props.virtualize === false ? Infinity : props.virtualize ?? 200);
  const big = { next: computed(() => lists.next().length > limit()), played: computed(() => lists.played().length > limit()) };
  const keys = new WeakMap<MediaItem, number>();
  let nextKey = 1;
  const keyOf = (x: MediaItem): number => { let k = keys.get(x); if (!k) { k = nextKey++; keys.set(x, k); } return k; };
  const section = (sec: Section, label: () => string): unknown => () => { big[sec](); return untrack(() => listView(sec, label)()); };

  // ---- header controls
  const show = (c: PlaylistControl): boolean => {
    if (!hasPart(props.controls as MaybeFn<boolean | readonly PlaylistControl[] | null | undefined>, c)) return false;
    if (c === "ab") return !!player;
    if (c === "sleep") return !!handle;
    if (c === "crossfade" || c === "gapless") return !!(handle && q && linked);
    if (c === "spaced") return !!player;
    return true;
  };
  const turn = (el: Element | undefined, frames: Keyframe[]): void => { if (el && !motionOff()) play(el, frames as never, { duration: 420, easing: "back", fill: "none" }); };
  let shuffleBtn: HTMLElement | undefined, repeatBtn: HTMLElement | undefined;
  const repeatLabel = (): string => { const m = repeatMode(); return m === "one" ? L().repeatOne ?? t`Repeat one` : m === "all" ? L().repeatAll ?? t`Repeat all` : L().repeatOff ?? t`Repeat off`; };
  const abLabel = (): string => { const lp = player?.loop(); return !lp ? L().abA ?? t`A-B loop: set A` : lp.b == null ? L().abB ?? t`A-B loop: set B` : L().abClear ?? t`Clear the A-B loop`; };
  const times = (list: readonly number[], get: () => number, set: (n: number) => void): MenuItem[] =>
    [{ label: L().off ?? t`Off`, radio: true, checked: () => get() < 2, onSelect: () => set(1) }, ...list.map((n) => ({ label: `${n}×`, radio: true, checked: () => get() === n, onSelect: () => set(n) }))];
  const controlsRow = (): unknown => {
    if (val(props.controls) === false) return null;
    const ctl: unknown[] = [];
    if (show("shuffle")) ctl.push(h(IconButton, {
      ref: (x: HTMLElement) => { shuffleBtn = x; }, class: "m-pl-shuffle", size: "sm", icon: ownIcon(props.icons?.shuffle, shuffleIcon, null), label: () => L().shuffle ?? t`Shuffle`,
      pressed: shuffled, disabled: () => !!props.disabled,
      onClick: () => { setShuffle(!untrack(shuffled)); turn(shuffleBtn?.querySelector("svg") ?? undefined, [{ transform: "scaleX(-1) rotate(-20deg)" }, { transform: "none" }]); },
    }));
    if (show("repeat")) ctl.push(h(IconButton, {
      ref: (x: HTMLElement) => { repeatBtn = x; }, class: () => cx("m-pl-repeat", `is-${repeatMode()}`), size: "sm", icon: ownIcon(props.icons?.repeat, repeatIcon, null), label: repeatLabel,
      pressed: () => repeatMode() !== "off", disabled: () => !!props.disabled,
      onClick: () => {
        const m = untrack(repeatMode), next: RepeatMode = m === "off" ? "all" : m === "all" ? "one" : "off";
        setRepeat(next);
        turn(repeatBtn?.querySelector("svg") ?? undefined, [{ transform: "rotate(-200deg) scale(.7)" }, { transform: "none" }]);
      },
    }, () => (repeatMode() === "one" ? h(Badge, { size: "xs", variant: "solid", tone: "primary", class: "m-pl-one" }, "1") : null)));
    if (show("ab") && player) ctl.push(h(IconButton, {
      class: "m-pl-ab", size: "sm", label: abLabel, pressed: () => !!player.loop(), disabled: () => !!props.disabled,
      onClick: () => player.setLoop(),
    }, h("span", { class: "m-pl-ab-text", "aria-hidden": "true" }, () => { const lp = player.loop(); return !lp ? "A·B" : lp.b == null ? "A…" : "A·B"; })));
    if (show("spaced")) {
      const opts = props.repeatOptions ?? [2, 3, 5];
      const hasCues = (): boolean => !!val(props.cues)?.length;
      ctl.push(h(Menu, {
        label: () => L().spaced ?? t`Spaced repeat`, variant: "ghost", size: "sm", class: () => cx("m-pl-spaced", (eachN() > 1 || lineN() > 1) && "is-on"),
        trigger: h("span", { class: "m-pl-trigger" }, ownIcon(props.icons?.spaced, spacedIcon), () => { const n = Math.max(eachN(), lineN()); return n > 1 ? h("span", { class: "m-pl-trigger-text" }, `${n}×`) : null; }),
        disabled: () => !!props.disabled,
        items: () => [
          { label: L().eachItem ?? t`Each item`, disabled: true },
          ...times(opts, eachN, (n) => setEachN(n)),
          ...(hasCues() ? ["-" as const, { label: L().eachLine ?? t`Each line`, disabled: true }, ...times(opts, lineN, (n) => setLineN(n))] : []),
        ],
      }));
    }
    if (show("sleep")) {
      const opts = props.sleepOptions ?? [5, 15, 30, 60];
      ctl.push(h(Menu, {
        label: () => L().sleep ?? t`Sleep timer`, variant: "ghost", size: "sm", class: () => cx("m-pl-sleep", sleepLeft() != null && "is-on"),
        trigger: h("span", { class: "m-pl-trigger" }, ownIcon(props.icons?.sleep, moon), () => { const s = sleepLeft(); return s != null ? h("span", { class: "m-pl-trigger-text m-pl-sleep-left" }, formatTime(Math.ceil(s))) : null; }),
        disabled: () => !!props.disabled,
        items: () => [
          ...opts.map((m) => ({ label: t`${m} min`, onSelect: () => setSleep(m) })),
          { label: L().endOfTrack ?? t`End of track`, onSelect: () => setSleep("end") },
          ...(sleepLeft() != null ? ["-" as const, { label: L().sleepOff ?? t`Turn the timer off`, onSelect: () => setSleep(null) }] : []),
        ],
      }));
    }
    if (show("crossfade")) {
      const opts = props.crossfadeOptions ?? [0, 3, 6, 12];
      const names: Record<FadeCurve, () => string> = { linear: () => t`Linear`, "equal-power": () => t`Equal power`, "s-curve": () => t`S-curve`, exp: () => t`Exponential` };
      ctl.push(h(Menu, {
        label: () => L().crossfade ?? t`Crossfade`, variant: "ghost", size: "sm", class: () => cx("m-pl-crossfade", fadeSec() > 0 && "is-on"),
        trigger: h("span", { class: "m-pl-trigger" }, ownIcon(props.icons?.crossfade, crossfadeIcon), () => (fadeSec() > 0 ? h("span", { class: "m-pl-trigger-text" }, t`${fadeSec()} s`) : null)),
        disabled: () => !!props.disabled,
        items: () => [
          ...opts.map((s) => ({ label: s ? t`${s} s` : L().off ?? t`Off`, radio: true, checked: () => fadeSec() === s, onSelect: () => setFadeSec(s) })),
          "-" as const,
          ...CURVES.map((c) => ({ label: names[c](), radio: true, checked: () => curve() === c, disabled: () => fadeSec() <= 0, onSelect: () => setCurve(c) })),
        ],
      }));
    }
    if (show("gapless")) ctl.push(h(IconButton, {
      class: "m-pl-gapless", size: "sm", icon: ownIcon(props.icons?.gapless, gaplessIcon, null), label: () => L().gapless ?? t`Gapless`,
      pressed: gaplessOn, disabled: () => !!props.disabled || fadeSec() > 0, onClick: () => setGapless(!untrack(gaplessOn)),
    }));
    return ctl.length || props.actions != null ? h("div", { class: "m-pl-controls", role: "group", "aria-label": () => val(props.title) || t`Queue` }, ctl, props.actions ?? null) : null;
  };

  const api: PlaylistApi = {
    items, index, playing, total, shuffle: shuffled, repeat: repeatMode,
    play: playAt, remove: removeAt, move, setShuffle, setRepeat,
  };
  props.onReady?.(api);

  const headerView = (): unknown => {
    if (props.header === false) return null;
    if (typeof props.header === "function") return (props.header as (a: PlaylistApi) => unknown)(api);
    if (props.header != null) return props.header;
    const title = (): string | null => { const v = val(props.title); return v === false ? null : v ?? L().title ?? t`Queue`; };
    const summary = (): unknown => {
      if (props.summary === false) return null;
      const n = items().length, s = total();
      if (typeof props.summary === "function") return props.summary(n, s);
      return [L().count?.(n) ?? t`${n} items`, s > 0 ? ` · ${formatTime(s)}` : ""].join("");
    };
    return h("div", { class: "m-pl-head" },
      h("div", { class: "m-pl-heading" }, () => (title() ? h("span", { class: "m-pl-title" }, title()) : null), h("span", { class: "m-pl-summary" }, summary)),
      controlsRow());
  };
  const emptyView = (): unknown => (props.empty === false ? null : props.empty != null ? ownPart(props.empty, () => null) : h(Empty, { size: "sm", title: () => L().empty ?? t`Nothing in the queue` }));
  const upNext = (): string => L().upNext ?? t`Up next`;
  const playedLabel = (): string => L().played ?? t`Played`;

  root = h("div", {
    class: () => cx("m-pl", shuffled() && "is-shuffled", drag() && "is-sorting", props.disabled && "is-disabled", val(props.class)),
    onKeyDown: onKey,
  },
  headerView(),
  () => (items().length ? null : emptyView()),
  () => (useSections() && lists.played().length ? h(Disclosure, { class: "m-pl-played", open: !!props.playedOpen, title: h("span", { class: "m-pl-section" }, playedLabel(), h(Badge, { size: "xs" }, () => String(lists.played().length))) }, section("played", playedLabel)) : null),
  () => (useSections() && lists.next().length ? h(SectionLabel, { class: "m-pl-upnext", label: upNext }) : null),
  section("next", () => (useSections() ? upNext() : val(props.title) || L().title || t`Queue`))) as HTMLElement;
  return root;
}
