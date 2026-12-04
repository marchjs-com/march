// march/studio view math: the pure numbers behind a timeline view (MediaTimeline and editors built on it). Time ↔ pixels
// at a zoom (px per second), zooming around a point, zoom to fit, the visible time range (culling, in pages so a scroll
// re-renders seldom), the rows of the tracks, ruler steps that keep labels apart, and where to scroll so a moving
// playhead stays in view. No DOM, no signals: plain functions, tested on their own.
import type { Clip, Track } from "./model.ts";
import { clipEnd } from "./model.ts";

/** Pixels of a time at a zoom (px per second). @tr Bir zamanın bir yakınlaştırmadaki pikseli (saniye başına px). */
export const timeToPx = (t: number, zoom: number): number => t * zoom;
/** Time of a pixel offset at a zoom. @tr Bir piksel konumunun bir yakınlaştırmadaki zamanı. */
export const pxToTime = (px: number, zoom: number): number => (zoom > 0 ? px / zoom : 0);
/** A zoom kept inside [min, max]. @tr [min, max] içinde tutulan bir yakınlaştırma. */
export const clampZoom = (z: number, min = 2, max = 4000): number => Math.min(max, Math.max(min, Number.isFinite(z) ? z : min));

/**
 * The scroll offset that keeps the time under `anchor` (px from the viewport's start) in place when the zoom changes.
 * @tr Yakınlaştırma değişince `anchor` (görünümün başından px) altındaki zamanı yerinde tutan kaydırma.
 */
export function zoomAround(from: number, to: number, scroll: number, anchor: number): number {
  const t = pxToTime(scroll + anchor, from);
  return Math.max(0, timeToPx(t, to) - anchor);
}

/** The zoom that shows `duration` seconds in `width` px (with `pad` px left over). @tr `duration` saniyeyi `width` px'e sığdıran yakınlaştırma (`pad` px boşlukla). */
export function fitZoom(duration: number, width: number, o: { min?: number | undefined; max?: number | undefined; pad?: number | undefined } = {}): number {
  const w = Math.max(1, width - (o.pad ?? 24));
  return clampZoom(duration > 0 ? w / duration : w / 10, o.min, o.max);
}

/**
 * The time range to draw for a viewport: `[from, to]` in seconds. It is rounded out to whole pages (one viewport
 * each, one page of overscan on both sides), so it changes only when the scroll crosses a page: culling re-renders
 * seldom. @tr Bir görünüm için çizilecek zaman aralığı (sayfalara yuvarlanır: kaydırma ancak bir sayfayı geçince değişir).
 */
export function visibleRange(scroll: number, width: number, zoom: number, overscan = 1): [number, number] {
  const w = Math.max(1, width), page = Math.floor(Math.max(0, scroll) / w);
  return [pxToTime(Math.max(0, page - overscan) * w, zoom), pxToTime((page + 1 + overscan) * w, zoom)];
}
/** The clips that reach into [from, to] (culling). @tr [from, to] aralığına giren klipler (ayıklama). */
export const clipsInRange = <C extends Clip>(clips: readonly C[], from: number, to: number): C[] => clips.filter((c) => c.start < to && clipEnd(c) > from);

/** One row of the timeline: its track id, top and height in px. @tr Zaman çizelgesinin bir satırı: iz kimliği, üstü ve yüksekliği (px). */
export interface TrackRow { id: string; top: number; height: number }
/** The rows of the tracks, stacked (a track's own `height` wins over `height`). @tr İzlerin üst üste satırları (izin kendi `height`'ı önceliklidir). */
export function trackLayout(tracks: readonly Pick<Track, "id" | "height">[], height = 56): { rows: TrackRow[]; total: number } {
  let top = 0;
  const rows = tracks.map((t) => { const r = { id: t.id, top, height: t.height ?? height }; top += r.height; return r; });
  return { rows, total: top };
}
/** The row under a y (px from the top of the rows); the nearest at the ends; -1 without rows. @tr Bir y'nin altındaki satır; uçlarda en yakını; satır yoksa -1. */
export function rowAt(rows: readonly TrackRow[], y: number): number {
  if (!rows.length) return -1;
  for (let i = 0; i < rows.length; i++) if (y < rows[i]!.top + rows[i]!.height) return i;
  return rows.length - 1;
}

const NICE = [1 / 30, 0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600];
/**
 * Ruler steps for a zoom: a labelled tick at least `minGap` px apart (`major`, s), minor ticks between (`minor`, s).
 * @tr Bir yakınlaştırma için cetvel adımları: etiketli çentikler en az `minGap` px arayla (`major`, s), aralarında küçük çentikler.
 */
export function rulerSteps(zoom: number, minGap = 84): { major: number; minor: number } {
  const major = NICE.find((s) => s * zoom >= minGap) ?? NICE[NICE.length - 1]!;
  const sub = major >= 60 ? 6 : major === 15 || major === 1 / 30 ? 3 : major === 2 || major === 0.2 ? 4 : 5;
  return { major, minor: major / (major === 1 / 30 ? 1 : sub) };
}
/** The grid a drag snaps to at a zoom: one frame, or a step at least `minGap` px wide. @tr Bir yakınlaştırmada sürüklemenin yapıştığı ızgara. */
export function gridStep(zoom: number, fps: number, minGap = 12): number {
  const frame = 1 / Math.max(1, fps);
  if (frame * zoom >= minGap) return frame;
  return NICE.find((s) => s >= frame && s * zoom >= minGap) ?? 60;
}

/**
 * Where to scroll so a playhead at `px` stays in view: null while it is inside [scroll + margin, scroll + width -
 * margin]; else a page turn that puts it `margin` px from the viewport's start.
 * @tr Kayan bir oynatma başının görünür kalması için kaydırma: içerideyse null, değilse bir sayfa çevirme.
 */
export function followScroll(px: number, scroll: number, width: number, margin = 48): number | null {
  if (width <= 0) return null;
  if (px >= scroll + margin && px <= scroll + width - margin) return null;
  return Math.max(0, px - margin);
}

/** "0:05", "1:02:03" or "0:05.12" (frames when `frames`) for ruler labels. @tr Cetvel etiketleri için "0:05", "1:02:03" ya da "0:05.12". */
export function rulerLabel(t: number, fps = 30, frames = false): string {
  const f = Math.round(t * fps), s = Math.floor(f / fps), two = (n: number): string => String(n).padStart(2, "0");
  const base = s >= 3600 ? `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`;
  return frames ? `${base}.${two(f % fps)}` : base;
}
