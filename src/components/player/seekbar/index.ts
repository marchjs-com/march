// Seekbar (march/player): the timeline of a player. Played fill, buffered ranges, chapter segments with gaps,
// highlighted ranges (intro, recap, credits), marks and bookmarks (a dot, or a small avatar above the track for
// timestamped comments), the A-B loop region, a "most played" heat line, and a waveform slot. Hovering or dragging
// shows a bubble with the time, the chapter / range / mark name and a video thumbnail (a sprite tile). The thumb grows
// under the pointer. Dragging scrubs (seek on release, or live); keyboard: arrows ±5 s (Shift ±1 s), PageUp/Down ±10%,
// Home / End, mirrored in right-to-left text. Reads and drives a MediaPlayer (march/av) or `value` / `onSeek`.
import "./seekbar.css";
import { signal, computed, untrack, batch } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, rest, clamp, isRtl, later, type MaybeFn, type ClassProp, type Handler } from "../../../ui/util.ts";
import { model } from "../../../forms/util.ts";
import { locked } from "../../../ui/behave.ts";
import { observeSize } from "../../../ui/observe.ts";
import { colorAttr, type ColorToken } from "../../../theme/colors.ts";
import { track, arrowStep } from "../../../behaviors/drag/index.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import type { MediaPlayer, TimeRange } from "../../../av/types.ts";
import type { Chapter, Thumbnail } from "../../../captions/model.ts";
import { TimeDisplay, clockText } from "../time-display/index.ts";
import { Avatar } from "../../social/avatar/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A highlighted span of the track (intro, recap, credits, a sponsor…). @tr Çubukta vurgulanan aralık (giriş, özet, jenerik…). */
export interface SeekRange { start: number; end: number; label?: string | undefined; kind?: "intro" | "recap" | "credits" | (string & {}) | undefined }
/** A mark: a bookmark or a timestamped comment; `avatar` (an image URL) draws a small round face above the track. @tr Bir işaret: yer imi ya da zamanlı yorum; `avatar` çubuğun üstünde küçük yuvarlak yüz çizer. */
export interface SeekMark { time: number; label?: string | undefined; color?: ColorToken | undefined; avatar?: string | undefined }
/** A thumbnail for a time: an image URL, or a sprite tile (`url` + `x`, `y`, `w`, `h` in px). @tr Bir zamanın küçük resmi: görsel adresi ya da sprite karesi. */
export type SeekThumb = string | { url: string; x?: number | undefined; y?: number | undefined; w?: number | undefined; h?: number | undefined };
/** What the bubble knows about a time. @tr Balonun bir zaman hakkında bildikleri. */
export interface SeekInfo { time: number; chapter: Chapter | null; range: SeekRange | null; mark: SeekMark | null; thumbnail: SeekThumb | null }

export interface SeekbarProps {
  /** The player to read and drive (march/av). Without it, `value` / `duration` / `onSeek` are used. @tr Okunacak ve sürülecek oynatıcı (march/av). Yoksa `value` / `duration` / `onSeek` kullanılır. */
  player?: MediaPlayer | undefined;
  /** Current time in seconds (without a player); `bind:value` writes the seeked time back. @tr Güncel zaman, saniye (oynatıcı yokken); `bind:value` atlanan zamanı geri yazar. */
  value?: MaybeFn<number | undefined>;
  /** Length in seconds (without a player). @tr Süre, saniye (oynatıcı yokken). */
  duration?: MaybeFn<number | undefined>;
  /** Called with the time to go to (after a drag, a click, a key, a mark). @tr Gidilecek zamanla çağrılır (sürükleme, tıklama, tuş, işaret sonrası). */
  onSeek?: Handler<[seconds: number]> | undefined;
  /** A drag or a key press starts. @tr Bir sürükleme ya da tuş basışı başlar. */
  onSeekStart?: Handler<[]> | undefined;
  /** A drag ends (after the seek). @tr Sürükleme biter (atlamadan sonra). */
  onSeekEnd?: Handler<[seconds: number]> | undefined;
  /** The time under the finger while dragging (null when it ends). @tr Sürüklerken parmağın altındaki zaman (bitince null). */
  onScrub?: Handler<[seconds: number | null]> | undefined;
  /** Seek while dragging (default: only on release; the thumb and the bubble preview the time). @tr Sürüklerken atla (varsayılan: yalnız bırakınca; başparmak ve balon zamanı önizler). */
  live?: boolean | undefined;
  /** Buffered ranges in seconds (default: the player's). @tr Saniye cinsinden tamponlanmış aralıklar (varsayılan: oynatıcınınki). */
  buffered?: MaybeFn<readonly TimeRange[] | undefined>;
  /** Chapters: segments with gaps, the title in the bubble (default: the player's). @tr Bölümler: aralıklı parçalar, başlık balonda (varsayılan: oynatıcınınki). */
  chapters?: MaybeFn<readonly Chapter[] | undefined>;
  /** Highlighted spans (`kind` intro, recap, credits or your own); the label shows in the bubble. @tr Vurgulanan aralıklar (`kind` intro, recap, credits ya da sizinki); etiket balonda görünür. */
  ranges?: MaybeFn<readonly SeekRange[] | undefined>;
  /** Bookmarks / timestamped comments: a dot on the track (or an avatar above it); a press seeks there. @tr Yer imleri / zamanlı yorumlar: çubukta nokta (ya da üstünde avatar); basınca oraya atlar. */
  marks?: MaybeFn<readonly SeekMark[] | undefined>;
  /** Called when a mark is pressed. @tr Bir işarete basılınca çağrılır. */
  onMark?: Handler<[mark: SeekMark]> | undefined;
  /** Dragging near a mark or a chapter start sticks to it (default true). @tr Bir işarete ya da bölüm başına yakın sürükleme ona yapışır (varsayılan true). */
  snap?: boolean | undefined;
  /** The A-B loop region (default: the player's `loop()`); null hides it. @tr A-B döngü bölgesi (varsayılan: oynatıcının `loop()`'u); null gizler. */
  loop?: MaybeFn<{ a: number; b: number | null } | null | undefined>;
  /** Thumbnail for a time (an URL or a sprite tile); default: the item's `thumbnails`, then the chapter image. @tr Bir zamanın küçük resmi (adres ya da sprite karesi); varsayılan: öğenin `thumbnails`'ı, sonra bölüm görseli. */
  thumbnail?: ((seconds: number) => SeekThumb | null | undefined) | false | undefined;
  /** Width of the thumbnail in the bubble, px (default 160). @tr Balondaki küçük resmin genişliği, px (varsayılan 160). */
  thumbnailWidth?: number | undefined;
  /** "Most played" heat (0–1 per equal slice), drawn as a smooth line above the track; default: the item's `heat`; false hides it. @tr "En çok oynatılan" ısı (eşit dilim başına 0–1), çubuğun üstünde yumuşak çizgi; varsayılan öğenin `heat`'i; false gizler. */
  heat?: MaybeFn<readonly number[] | false | undefined>;
  /** When the heat line shows: "hover" (default) or "always". @tr Isı çizgisi ne zaman görünür: "hover" (varsayılan) ya da "always". */
  heatShow?: "hover" | "always" | undefined;
  /** A waveform above the track: a node, or `(width) => node`. @tr Çubuğun üstünde dalga biçimi: bir düğüm ya da `(width) => düğüm`. */
  waveform?: unknown | ((width: number) => unknown);
  /** Peaks (0–1) drawn as simple bars when no `waveform` is given; default: the item's `peaks`. @tr `waveform` yoksa basit çubuklar olarak çizilen tepeler (0–1); varsayılan öğenin `peaks`'i. */
  peaks?: MaybeFn<readonly number[] | false | undefined>;
  /** The hover bubble: true (default), false, or `(info) => node` for your own content. @tr Üzerine gelme balonu: true (varsayılan), false ya da kendi içeriğiniz için `(info) => düğüm`. */
  bubble?: boolean | ((info: SeekInfo) => unknown) | undefined;
  /** The thumb: true (default), false, or your own node. @tr Başparmak: true (varsayılan), false ya da kendi düğümünüz. */
  thumb?: unknown;
  /** Seconds an arrow key moves (default 5); Shift: `fineStep`. @tr Bir ok tuşunun kaydırdığı saniye (varsayılan 5); Shift: `fineStep`. */
  keyStep?: number | undefined;
  /** Seconds an arrow key moves with Shift (default 1). @tr Shift ile ok tuşunun kaydırdığı saniye (varsayılan 1). */
  fineStep?: number | undefined;
  /** Share of the length PageUp / PageDown moves (default 0.1). @tr PageUp / PageDown'ın kaydırdığı süre payı (varsayılan 0.1). */
  pageStep?: number | undefined;
  /** sm, md (default) or lg: the track's thickness. @tr sm, md (varsayılan) ya da lg: çubuğun kalınlığı. */
  size?: MaybeFn<"sm" | "md" | "lg" | undefined>;
  /** A theme color token for the played fill and the thumb (default: the accent). @tr Çalınan dolgu ve başparmak için tema renk belirteci (varsayılan: vurgu rengi). */
  color?: MaybeFn<ColorToken | undefined>;
  /** The thumb grows under the pointer and the bubble pops: false (or reduced motion) keeps them still. @tr Başparmak işaretçinin altında büyür, balon belirir: false (ya da azaltılmış hareket) sabit tutar. */
  motion?: MaybeFn<boolean | undefined>;
  /** Clock text of a time (bubble and spoken value); default "1:23" / "1:02:03". @tr Bir zamanın saat metni (balon ve sesli değer); varsayılan "1:23" / "1:02:03". */
  format?: ((seconds: number) => string) | undefined;
  /** Spoken value (`aria-valuetext`); default "1:23 of 4:05" plus the chapter. @tr Sesli okunan değer (`aria-valuetext`); varsayılan "1:23 / 4:05" ve bölüm. */
  valueText?: ((seconds: number, duration: number) => string) | undefined;
  /** Own texts: `seek` (the name, "Seek"), `of` ("{0} of {1}"), `live` ("Live"). @tr Kendi metinleriniz: `seek` (ad), `of` ("{0} / {1}"), `live` ("Canlı"). */
  labels?: { seek?: string | undefined; of?: string | undefined; live?: string | undefined } | undefined;
  /** Cannot be moved. @tr Hareket ettirilemez. */
  disabled?: MaybeFn<boolean | undefined>;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
  [attr: string]: unknown;
}

const OWN = ["player", "value", "setValue", "onChange", "duration", "onSeek", "onSeekStart", "onSeekEnd", "onScrub", "live", "buffered", "chapters", "ranges", "marks", "onMark", "snap", "loop",
  "thumbnail", "thumbnailWidth", "heat", "heatShow", "waveform", "peaks", "bubble", "thumb", "keyStep", "fineStep", "pageStep", "size", "color", "motion", "format", "valueText", "labels", "disabled"];
const pct = (v: number): string => `${clamp(v * 100, 0, 100)}%`;
const fill = (s: string, a: string, b: string): string => s.replace("{0}", a).replace("{1}", b);
const SNAP_PX = 7;
const sameThumb = (a: SeekThumb | null, b: SeekThumb | null): boolean =>
  a === b || (!!a && !!b && typeof a === "object" && typeof b === "object" && a.url === b.url && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h);

/** Smooth path (Catmull-Rom as cubic Béziers) through values 0–1 on a `w`×`hh` box; `area` closes it to the bottom. */
export function heatPath(values: readonly number[], w = 1000, hh = 40, area = false): string {
  const n = values.length;
  if (!n) return "";
  const pts = (n === 1 ? [values[0]!, values[0]!] : values).map((v, i, a) => [(i / (a.length - 1)) * w, hh - clamp(v || 0, 0, 1) * hh * 0.92] as const);
  const r = (x: number): number => Math.round(x * 10) / 10;
  let d = `M${r(pts[0]![0])} ${r(pts[0]![1])}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i]!, p1 = pts[i]!, p2 = pts[i + 1]!, p3 = pts[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${r(c1[0]!)} ${r(clamp(c1[1]!, 0, hh))} ${r(c2[0]!)} ${r(clamp(c2[1]!, 0, hh))} ${r(p2[0])} ${r(p2[1])}`;
  }
  return area ? `${d} L${w} ${hh} L0 ${hh} Z` : d;
}

/**
 * `<Seekbar player={player} />`, `<Seekbar bind:value={$t} duration={245} chapters={chapters} marks={[{ time: 42, label: "Best part" }]} />`,
 * `<Seekbar player={player} live heatShow="always" thumbnail={(t) => ({ url: "/sprite.jpg", x: …, y: 0, w: 160, h: 90 })} />`.
 */
export function Seekbar(props: SeekbarProps): Element {
  const p = props.player;
  const [own, setOwn] = model<number>(props, 0, "value");
  const D = computed(() => Math.max(0, (p ? p.duration() : val(props.duration)) || 0));
  const isLive = computed(() => !!p?.live());
  const now = computed(() => clamp((p ? p.time() : val(own() as MaybeFn<number>)) || 0, 0, D() || Infinity));
  const scrub = signal<number | null>(null);
  const shown = computed(() => scrub() ?? now());
  const hover = signal<number | null>(null); // time under the pointer
  const keyed = signal(false); // the bubble shows for a moment after a key
  const dragging = signal(false);
  const width = signal(0);
  const rtl = signal(false);

  const item = (): ReturnType<MediaPlayer["item"]> | null => (p ? p.item() : null);
  const chapters = computed((): Chapter[] => {
    const list = [...((props.chapters !== undefined ? val(props.chapters) : p?.chapters()) ?? [])].sort((a, b) => a.start - b.start);
    return list.map((c, i) => ({ ...c, end: c.end ?? list[i + 1]?.start ?? D() }));
  });
  const ranges = computed(() => val(props.ranges) ?? []);
  const marks = computed(() => val(props.marks) ?? []);
  const buffered = computed(() => (props.buffered !== undefined ? val(props.buffered) : p?.buffered()) ?? []);
  const loop = computed(() => (props.loop !== undefined ? val(props.loop) : p?.loop()) ?? null);
  const heat = computed(() => { const v = props.heat !== undefined ? val(props.heat) : item()?.heat; return v && v.length ? v : null; });
  const peaks = computed(() => { const v = props.peaks !== undefined ? val(props.peaks) : item()?.peaks; return v && v.length ? v : null; });
  const frac = (sec: number): number => { const d = D(); return d > 0 ? clamp(sec / d, 0, 1) : 0; };
  const clock = (sec: number): string => (props.format ? props.format(sec) : clockText(sec, D() >= 3600));
  const off = (): boolean => locked(props) || D() <= 0 || isLive();

  // what is at a time: chapter, range, mark (within a few px), thumbnail
  const at = <T extends { start: number; end?: number | undefined }>(list: readonly T[], sec: number): T | null => list.find((c) => sec >= c.start && sec < (c.end ?? Infinity)) ?? null;
  const near = (sec: number): SeekMark | null => {
    const tol = width() > 0 ? (SNAP_PX / width()) * D() : 0;
    let best: SeekMark | null = null;
    for (const m of marks()) if (Math.abs(m.time - sec) <= tol && (!best || Math.abs(m.time - sec) < Math.abs(best.time - sec))) best = m;
    return best;
  };
  const thumbOf = (sec: number): SeekThumb | null => {
    if (props.thumbnail === false) return null;
    if (props.thumbnail) return props.thumbnail(sec) ?? null;
    const tiles: readonly Thumbnail[] = item()?.thumbnails ?? [];
    const tile = tiles.find((x) => sec >= x.start && sec < x.end) ?? (tiles.length && sec >= tiles[tiles.length - 1]!.end ? tiles[tiles.length - 1]! : null);
    if (tile) return tile.w ? { url: tile.url, x: tile.x, y: tile.y, w: tile.w, h: tile.h } : tile.url;
    return at(chapters(), sec)?.image ?? null;
  };
  const info = (sec: number): SeekInfo => ({ time: sec, chapter: at(chapters(), sec), range: at(ranges(), sec), mark: near(sec), thumbnail: thumbOf(sec) });
  // a dragged time sticks to a mark or a chapter start a few px away
  const snapped = (sec: number): number => {
    if (props.snap === false) return sec;
    const m = near(sec);
    if (m) return m.time;
    const tol = width() > 0 ? (SNAP_PX / width()) * D() : 0;
    const c = chapters().find((x) => x.start > 0 && Math.abs(x.start - sec) <= tol);
    return c ? c.start : sec;
  };

  function seek(sec: number): void {
    const s = clamp(sec, 0, untrack(D));
    if (p) p.seek(s); else setOwn(s);
    props.onSeek?.(s);
  }

  // ── the track: background, buffered, ranges, loop, hover fill, played fill; chapter gaps cut by a mask ──
  const mask = (): Record<string, string | null> => {
    const cuts = chapters().filter((c) => c.start > 0 && c.start < D()).map((c) => frac(c.start) * 100);
    if (!cuts.length) return { "mask-image": null };
    const g = "var(--m-seek-gap) / 2";
    const stops = cuts.flatMap((c) => [`#000 calc(${c}% - ${g})`, `transparent calc(${c}% - ${g})`, `transparent calc(${c}% + ${g})`, `#000 calc(${c}% + ${g})`]);
    return { "mask-image": `linear-gradient(to ${rtl() ? "left" : "right"}, #000 0, ${stops.join(", ")}, #000 100%)` };
  };
  const span = (cls: string, a: () => number, b: () => number, extra: Record<string, unknown> = {}): Element =>
    h("span", { class: cls, style: () => ({ "inset-inline-start": pct(a()), "inline-size": pct(Math.max(0, b() - a())) }), ...extra }) as Element;
  const scale = (cls: string, f: () => number): Element => h("span", { class: cls, style: () => ({ transform: `scaleX(${f()})` }) }) as Element;
  const trackEl = h("span", { class: "m-seek-track", style: mask },
    h("span", { class: "m-seek-bg" }),
    () => buffered().map((r) => span("m-seek-buffered", () => frac(r.start), () => frac(r.end))),
    () => ranges().map((r) => span(cx("m-seek-range", r.kind && `m-seek-range-${r.kind}`), () => frac(r.start), () => frac(r.end), { "data-kind": r.kind ?? null })),
    () => { const l = loop(); return l ? span(cx("m-seek-loop", l.b == null && "is-open"), () => frac(l.a), () => frac(l.b ?? l.a)) : null; },
    scale("m-seek-hoverfill", () => (hover() == null || dragging() ? 0 : frac(hover()!))),
    scale("m-seek-played", () => (isLive() ? 1 : frac(shown()))),
  ) as HTMLElement;
  const dots = h("span", { class: "m-seek-dots", "aria-hidden": "true" },
    () => marks().filter((m) => !m.avatar).map((m) => h("span", {
      class: "m-seek-mark", "data-m-color": colorAttr(m.color), style: () => ({ "inset-inline-start": pct(frac(m.time)) }),
      onPointerDown: (e: PointerEvent) => { e.stopPropagation(); }, onClick: () => pressMark(m),
    })),
    () => { const l = loop(); return l ? [h("span", { class: "m-seek-loop-pin", "data-pin": "A", style: () => ({ "inset-inline-start": pct(frac(l.a)) }) }), l.b != null ? h("span", { class: "m-seek-loop-pin", "data-pin": "B", style: () => ({ "inset-inline-start": pct(frac(l.b!)) }) }) : null] : null; },
  );
  function pressMark(m: SeekMark): void {
    if (untrack(off)) return;
    seek(m.time);
    props.onMark?.(m);
  }

  // ── the thumb: positioned at the time; its knob grows under the pointer ──
  const knob = props.thumb === false ? null : h("span", { class: "m-seek-knob" }, props.thumb != null && props.thumb !== true ? props.thumb : null) as HTMLElement;
  const thumb = knob && h("span", { class: "m-seek-thumb", "aria-hidden": "true", style: () => ({ "inset-inline-start": pct(isLive() ? 1 : frac(shown())) }) }, knob);
  let grown = false, inside = false, cancelled = false;
  function grow(on: boolean): void {
    if (!knob || on === grown) return;
    grown = on;
    const frames = [{ transform: on ? "scale(1)" : "scale(1.5)" }, { transform: on ? "scale(1.5)" : "scale(1)" }];
    if (untrack(() => still(props.motion))) { knob.style.setProperty("transform", on ? "scale(1.5)" : "scale(1)"); return; }
    play(knob, frames, { duration: on ? 260 : 200, easing: on ? "back" : "out", fill: "forwards" });
  }

  // ── art above the track: the heat line (most played) and the waveform ──
  const heatEl = (): unknown => {
    const v = heat();
    if (!v) return null;
    return h("svg", { class: cx("m-seek-heat", props.heatShow === "always" && "is-always"), viewBox: "0 0 1000 40", preserveAspectRatio: "none", "aria-hidden": "true", focusable: "false" },
      h("path", { class: "m-seek-heat-area", d: heatPath(v, 1000, 40, true) }),
      h("path", { class: "m-seek-heat-line", d: heatPath(v, 1000, 40), "vector-effect": "non-scaling-stroke" }));
  };
  const bars = (v: readonly number[], cls: string): Element => h("svg", { class: cls, viewBox: `0 0 ${v.length * 3} 32`, preserveAspectRatio: "none", "aria-hidden": "true", focusable: "false" },
    v.map((x, i) => { const hh = Math.max(1.5, clamp(x || 0, 0, 1) * 32); return h("rect", { x: i * 3 + 0.5, y: (32 - hh) / 2, width: 2, height: hh, rx: 1 }); })) as Element;
  const wave = (): unknown => {
    const w = props.waveform;
    if (w != null && w !== false) return h("span", { class: "m-seek-wave" }, typeof w === "function" ? () => (width() > 0 ? (w as (n: number) => unknown)(width()) : null) : w);
    const v = peaks();
    if (!v) return null;
    // the placeholder: bars, and the same bars in the played color clipped to the played part
    return h("span", { class: "m-seek-wave m-seek-peaks" }, bars(v, "m-seek-peaks-base"),
      h("span", { class: "m-seek-peaks-played", style: () => ({ "clip-path": rtl() ? `inset(0 0 0 ${pct(1 - frac(shown()))})` : `inset(0 ${pct(1 - frac(shown()))} 0 0)` }) }, bars(v, "m-seek-peaks-on")));
  };
  const faces = (): unknown => {
    const list = marks().filter((m) => m.avatar);
    if (!list.length) return null;
    return h("span", { class: "m-seek-faces", "aria-hidden": "true" }, list.map((m) => h("span", {
      class: "m-seek-face", "data-m-color": colorAttr(m.color), style: () => ({ "inset-inline-start": pct(frac(m.time)) }),
      onPointerEnter: () => hover.set(m.time), onClick: () => pressMark(m),
    }, h(Avatar, { src: m.avatar, name: m.label ?? "", size: "xs", decorative: true }))));
  };

  // ── the bubble: thumbnail, name, time; follows the pointer (or the thumb while dragging / keying) ──
  const bubbleAt = computed((): number | null => (scrub() != null ? scrub() : hover() != null ? hover() : keyed() ? now() : null));
  const thumbW = props.thumbnailWidth ?? 160;
  const picture = (th: SeekThumb | null): unknown => {
    if (!th) return null;
    const url = typeof th === "string" ? th : th.url;
    const css = `url("${encodeURI(url).replace(/"/g, "%22")}")`;
    if (typeof th === "string" || !th.w || !th.h) return h("span", { class: "m-seek-pic", style: { "inline-size": `${thumbW}px`, "background-image": css } });
    const k = thumbW / th.w;
    return h("span", { class: "m-seek-pic is-sprite", style: { "inline-size": `${thumbW}px`, "block-size": `${Math.round(th.h * k)}px` } },
      h("span", { class: "m-seek-sprite", style: { width: `${th.w}px`, height: `${th.h}px`, "background-image": css, "background-position": `${-(th.x ?? 0)}px ${-(th.y ?? 0)}px`, transform: `scale(${k})` } }));
  };
  const binfo = computed((): SeekInfo | null => { const sec = bubbleAt(); return sec == null ? null : info(sec); });
  const pic = computed(() => binfo()?.thumbnail ?? null, { equals: sameThumb });
  const name = computed(() => { const i = binfo(); return i ? i.mark?.label ?? i.range?.label ?? i.chapter?.title ?? null : null; });
  const bubbleEl = props.bubble === false ? null : h("span", {
    class: () => cx("m-seek-bubble", pic() && "is-pic", bubbleAt() != null && !off() && "is-shown"), "aria-hidden": "true",
  }, typeof props.bubble === "function" ? () => { const i = binfo(); return i ? (props.bubble as (x: SeekInfo) => unknown)(i) : null; } : [
    () => picture(pic()),
    () => (name() ? h("span", { class: "m-seek-name" }, name()) : null),
    h(TimeDisplay, { time: () => bubbleAt() ?? 0, duration: D, mode: "elapsed", toggle: false, size: "sm", class: "m-seek-time", format: props.format ? (sec: number) => props.format!(sec) : undefined }),
  ]) as HTMLElement | null;
  // the bubble's place: over the time (from the inline start), kept inside the bar
  const bubbleX = computed(() => {
    const sec = bubbleAt();
    if (sec == null) return 0;
    const w = width(), x = frac(sec) * w;
    const half = (bubbleEl?.offsetWidth ?? thumbW) / 2;
    return w > 2 * half ? clamp(x, half, w - half) : w / 2;
  });
  const bubbleLayer = bubbleEl && h("span", { class: "m-seek-bubble-layer", style: () => ({ "inset-inline-start": `${bubbleX()}px` }) }, bubbleEl);

  // ── the root: the slider ──
  const valueText = (): string => {
    if (isLive()) return props.labels?.live ?? t`Live`;
    const sec = shown(), d = D();
    if (props.valueText) return props.valueText(sec, d);
    const base = fill(props.labels?.of ?? t`{0} of {1}`, clock(sec), clock(d));
    const c = at(chapters(), sec);
    return c ? `${base}, ${c.title}` : base;
  };
  const rail = h("span", { class: "m-seek-rail" }, trackEl, dots, thumb) as HTMLElement;
  const root = h("div", {
    ...rest(props, OWN),
    class: () => cx("m-seek", `m-seek-${val(props.size) ?? "md"}`, rtl() && "is-rtl", dragging() && "is-dragging", (hover() != null || dragging()) && "is-hover", heat() && "is-heat", isLive() && "is-live", off() && "is-off", still(props.motion) && "is-still", val(props.class)),
    "data-m-color": () => colorAttr(val(props.color)),
    role: "slider", tabindex: () => (locked(props) ? "-1" : "0"), "aria-label": () => props.labels?.seek ?? t`Seek`, "aria-orientation": "horizontal",
    "aria-valuemin": "0", "aria-valuemax": () => String(Math.round(D())), "aria-valuenow": () => String(Math.round(shown())), "aria-valuetext": valueText,
    "aria-disabled": () => (off() ? "true" : null),
    onKeyDown: key, onBlur: () => keyed.set(false),
    onPointerMove: (e: PointerEvent) => { if (!dragging() && e.pointerType !== "touch") hoverAt(e.clientX); },
    onPointerEnter: () => { inside = true; measure(); grow(true); },
    onPointerLeave: () => { inside = false; if (!dragging()) { hover.set(null); grow(false); } },
  }, bubbleLayer, heatEl, wave, faces, rail) as HTMLElement;

  function measure(): void { rtl.set(isRtl(root)); }
  function hoverAt(clientX: number): void {
    const r = rail.getBoundingClientRect();
    if (!r.width) return;
    if (r.width !== untrack(width)) width.set(r.width);
    let x = clamp((clientX - r.left) / r.width, 0, 1);
    if (untrack(rtl)) x = 1 - x;
    hover.set(x * untrack(D));
  }
  function key(e: KeyboardEvent): void {
    if (e.key === "Escape" && untrack(dragging)) { cancelled = true; return; } // the drag behavior ends it; nothing is seeked
    if (untrack(off)) return;
    const st = arrowStep(e, isRtl(root));
    if (!st) return;
    e.preventDefault();
    const d = untrack(D), cur = untrack(now);
    const page = e.key === "PageUp" || e.key === "PageDown";
    const dir = Math.sign(st.dx || -st.dy);
    const step = page ? d * (props.pageStep ?? 0.1) : e.shiftKey ? props.fineStep ?? 1 : props.keyStep ?? 5;
    props.onSeekStart?.();
    seek(st.home ? 0 : st.end ? d : cur + dir * step);
    keyed.set(true);
    later(() => keyed.set(false), 1200);
  }

  // drag (the one drag behavior): a press jumps, a drag scrubs; seek on release (or live)
  track(rail, {
    area: () => rail, rtl: () => isRtl(root),
    onStart: (pt) => {
      if (untrack(off)) return false;
      measure();
      if (pt.rect.width) width.set(pt.rect.width);
      root.focus({ preventScroll: true });
      cancelled = false;
      dragging.set(true); grow(true);
      props.onSeekStart?.();
      return;
    },
    onMove: (pt) => {
      const sec = snapped(pt.x * untrack(D));
      batch(() => { scrub.set(sec); hover.set(null); });
      props.onScrub?.(sec);
      if (props.live && !cancelled) seek(sec);
    },
    onEnd: () => {
      const sec = untrack(scrub);
      batch(() => { dragging.set(false); scrub.set(null); });
      if (sec != null && !cancelled) { seek(sec); props.onSeekEnd?.(sec); }
      props.onScrub?.(null);
      if (!inside) grow(false);
    },
  });
  observeSize(root, (s) => { width.set(rail.getBoundingClientRect().width || s.width); measure(); });
  return root;
}
