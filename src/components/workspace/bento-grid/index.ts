// BentoGrid (march/workspace): a grid of tiles of different sizes (1×1, 2×1, 1×2, 2×2 … any span) packed densely,
// with as many columns as the width holds. Each tile is a Card with an optional media layer, icon, title, sub text and
// body, a link or an action; they rise in one after another when the grid comes into view and lift (or tilt) under the
// pointer, all on the motion engine and replaceable or off. In edit mode tiles are reordered by drag or keyboard
// (march/behaviors/sortable, axis "grid") and resized by their corner handle or Shift + arrow keys; `onChange` gets
// the new layout (without it the grid keeps the change itself).
import "./bento-grid.css";
import { signal, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages, dir } from "../../../core/i18n.ts";
import { val, cx, setStyle, clamp, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { icon } from "../../../ui/util.ts";
import { observeSize, whenVisible } from "../../../ui/observe.ts";
import { play, type Played } from "../../../motion/play.ts";
import { still, motionPreset } from "../../../motion/engine/parts.ts";
import { sortable, reorder } from "../../../behaviors/sortable/index.ts";
import { pointerDrag } from "../../../behaviors/drag/index.ts";
import { withColor, type ColorToken } from "../../../theme/colors.ts";
import { ownIcon } from "../../../ui/parts.ts";
import { Card } from "../../data/card/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { maximize } from "../../../icons/glyphs/maximize.ts";
import type { IconProp } from "../../../icons/types.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A tile's size in grid cells: "2x1" (2 columns, 1 row) or `{ cols, rows }`. */
export type BentoSpan = `${number}x${number}` | { cols: number; rows: number };

/** One tile. */
export interface BentoTile {
  /** Stable id (the key of reorders and the layout). */
  id: string;
  /** Size in cells (default "1x1"). */
  span?: BentoSpan | undefined;
  title?: unknown;
  sub?: unknown;
  body?: unknown;
  /** A picture, video or drawing that fills the tile behind its text. */
  media?: unknown;
  icon?: IconProp;
  /** Theme colour token of the tile's accent ("brand-orange", "cat-3" …). */
  color?: ColorToken | undefined;
  /** The whole tile is a link. */
  href?: string | undefined;
  /** The whole tile is a button. */
  onClick?: Handler<[tile: BentoTile]> | undefined;
  /** Anything else your `render` needs. */
  [key: string]: unknown;
}

/** Own texts. */
export interface BentoGridLabels {
  /** The grid's name (default "Tiles"). */
  grid?: string | undefined;
  /** The resize handle's name (default "Resize Sales"). */
  resize?: ((title: string) => string) | undefined;
  /** Said after a size change (default "2 columns × 1 row"). */
  size?: ((cols: number, rows: number) => string) | undefined;
  /** How to move and resize in edit mode (each tile's description). */
  hint?: string | undefined;
}

export interface BentoGridProps {
  /** The tiles, in reading order. @tr Karolar, okuma sırasıyla. */
  tiles: MaybeFn<readonly BentoTile[]>;
  /** Your own tile content: `(tile, index) => node` (it goes inside the tile's card). @tr Kendi karo içeriğin: `(tile, index) => node` (karonun kartının içine girer). */
  render?: ((tile: BentoTile, index: number) => unknown) | undefined;
  /** Column count, or "auto" (default: as many as fit `minWidth`). @tr Sütun sayısı ya da "auto" (varsayılan: `minWidth`'e göre sığan kadar). */
  columns?: MaybeFn<number | "auto" | undefined>;
  /** Narrowest column in px with columns="auto" (default 180). @tr columns="auto" iken en dar sütun, px (varsayılan 180). */
  minWidth?: MaybeFn<number | undefined>;
  /** Row height in px (default 150). @tr Satır yüksekliği, px (varsayılan 150). */
  rowHeight?: MaybeFn<number | undefined>;
  /** Gap between tiles in px (default 12). @tr Karolar arası boşluk, px (varsayılan 12). */
  gap?: MaybeFn<number | undefined>;
  /** Fill holes with later smaller tiles (default true); false keeps the reading order strictly. @tr Boşlukları sonraki küçük karolarla doldurur (varsayılan true); false okuma sırasını tam korur. */
  dense?: MaybeFn<boolean | undefined>;
  /** Edit mode: drag or Space + arrows reorder, the corner handle or Shift + arrows resize. @tr Düzenleme kipi: sürükleme ya da Boşluk + oklar sıralar, köşe tutamağı ya da Shift + oklar boyutlandırır. */
  editable?: MaybeFn<boolean | undefined>;
  /** Largest span in edit mode (default 4 × 3). @tr Düzenleme kipinde en büyük boyut (varsayılan 4 × 3). */
  maxSpan?: { cols: number; rows: number } | undefined;
  /** Called with the tiles in their new order and sizes. @tr Karolarla yeni sıraları ve boyutlarıyla çağrılır. */
  onChange?: Handler<[tiles: BentoTile[]]> | undefined;
  /** How tiles come in when the grid is first seen: "rise" (default), "fade", "pop", "none" / false, or `(el, index) => playback`. @tr Izgara ilk görününce karoların gelişi: "rise" (varsayılan), "fade", "pop", "none" / false ya da `(el, index) => playback`. */
  reveal?: "rise" | "fade" | "pop" | "none" | false | ((el: HTMLElement, index: number) => Played | void) | undefined;
  /** Ms between two tiles' entrances (default 60). @tr İki karonun girişi arasındaki ms (varsayılan 60). */
  stagger?: number | undefined;
  /** Under the pointer: "lift" (default), "tilt" (3D toward the pointer), "none" / false, or `(el) => cleanup`. @tr İşaretçi altında: "lift" (varsayılan), "tilt" (işaretçiye doğru 3B), "none" / false ya da `(el) => cleanup`. */
  hover?: "lift" | "tilt" | "none" | false | ((el: HTMLElement) => (() => void) | void) | undefined;
  /** false (or reduced motion): nothing moves. @tr false (ya da azaltılmış hareket): hiçbir şey hareket etmez. */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Icon of the resize handle (default: the maximize glyph). @tr Boyutlandırma tutamağının ikonu (varsayılan: büyütme simgesi). */
  resizeIcon?: IconProp;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: BentoGridLabels | undefined;
  /** Extra classes on the grid. @tr Izgaraya eklenen sınıflar. */
  class?: ClassProp;
}

/** "2x1" / { cols, rows } → { cols, rows } (at least 1 × 1). */
export function parseSpan(s: BentoSpan | undefined): { cols: number; rows: number } {
  if (!s) return { cols: 1, rows: 1 };
  if (typeof s === "object") return { cols: Math.max(1, Math.round(s.cols)), rows: Math.max(1, Math.round(s.rows)) };
  const [c, r] = s.split(/[x×]/).map(Number);
  return { cols: Math.max(1, c || 1), rows: Math.max(1, r || 1) };
}
/** How many columns of at least `min` px (with `gap` between) fit in `width`. */
export const bentoColumns = (width: number, min: number, gap: number): number => Math.max(1, Math.floor((width + gap) / (min + gap)));

const REVEAL: Record<string, Keyframe[]> = {
  rise: [{ opacity: 0, transform: "translateY(18px) scale(.98)" }, { opacity: 1, transform: "none" }],
  fade: [{ opacity: 0 }, { opacity: 1 }],
};

/**
 * `<BentoGrid tiles={[{ id: "sales", span: "2x2", title: "Satışlar", body: <Sparkline … /> }, …]} editable={$edit}
 * onChange={(t) => $tiles = t} />`
 */
export function BentoGrid(props: BentoGridProps): Element {
  const L = (): BentoGridLabels => props.labels ?? {};
  // the layout as drawn: the given tiles, or the grid's own copy after an edit without onChange
  const own = signal<readonly BentoTile[] | null>(null);
  effect(() => { val(props.tiles); untrack(() => own.set(null)); });
  const tiles = (): readonly BentoTile[] => own() ?? val(props.tiles) ?? [];
  const cols = signal(1);
  const live = signal<{ id: string; cols: number; rows: number } | null>(null);
  const said = signal("");
  const editing = (): boolean => !!val(props.editable);
  const max = (): { cols: number; rows: number } => props.maxSpan ?? { cols: 4, rows: 3 };
  let root!: HTMLElement;

  const commit = (next: BentoTile[]): void => { if (props.onChange) props.onChange(next); else own.set(next); };
  const spanOf = (tile: BentoTile): { cols: number; rows: number } => {
    const l = live(), s = l && l.id === tile.id ? l : parseSpan(tile.span);
    return { cols: Math.min(s.cols, cols()), rows: s.rows };
  };
  const resize = (id: string, c: number, r: number, speak = true): void => {
    const m = max(), cc = clamp(c, 1, Math.min(m.cols, untrack(cols))), rr = clamp(r, 1, m.rows);
    const list = untrack(tiles), at = list.findIndex((x) => x.id === id);
    if (at < 0) return;
    const cur = parseSpan(list[at]?.span);
    if (cur.cols === cc && cur.rows === rr) return;
    const next = list.map((x) => (x.id === id ? { ...x, span: `${cc}x${rr}` as BentoSpan } : x));
    commit(next);
    if (speak) said.set((L().size ?? ((a: number, b: number) => t`${a} columns × ${b} rows`))(cc, rr));
  };

  // the resize handle: drag by whole cells, or arrows on the focused handle
  const handle = (tile: BentoTile): unknown => h(IconButton, {
    class: "m-bento-resize", size: "xs", variant: "solid", shape: "round", title: false,
    label: () => (L().resize ?? ((n: string) => t`Resize ${n}`))(typeof tile.title === "string" ? tile.title : tile.id),
    icon: ownIcon(props.resizeIcon ?? undefined, maximize, "m-bento-own"),
    onPointerDown: (e: PointerEvent) => {
      e.stopPropagation();
      const start = parseSpan(tile.span), el = (e.currentTarget as HTMLElement).closest<HTMLElement>(".m-bento-tile");
      const cell = (n: number, size: number, gap: number): number => n / (size + gap);
      const g = val(props.gap) ?? 12, rh = val(props.rowHeight) ?? 150, cw = el ? (el.getBoundingClientRect().width + g) / start.cols - g : 180;
      const rtl = dir() === "rtl";
      pointerDrag(e, {
        threshold: 2,
        onMove: (p) => { const c = clamp(Math.round(start.cols + cell(rtl ? -p.dx : p.dx, cw, g)), 1, Math.min(max().cols, untrack(cols))), r = clamp(Math.round(start.rows + cell(p.dy, rh, g)), 1, max().rows); live.set({ id: tile.id, cols: c, rows: r }); },
        onEnd: (_p, cancelled) => { const l = untrack(live); live.set(null); if (!cancelled && l) resize(tile.id, l.cols, l.rows); },
      });
    },
    onKeyDown: (e: KeyboardEvent) => {
      const s = parseSpan(tile.span), fwd = dir() === "rtl" ? "ArrowLeft" : "ArrowRight", back = dir() === "rtl" ? "ArrowRight" : "ArrowLeft";
      const d = e.key === fwd ? [1, 0] : e.key === back ? [-1, 0] : e.key === "ArrowDown" ? [0, 1] : e.key === "ArrowUp" ? [0, -1] : null;
      if (!d) return;
      e.preventDefault(); e.stopPropagation();
      resize(tile.id, s.cols + (d[0] as number), s.rows + (d[1] as number));
    },
  });

  const tileEl = (tile: BentoTile, i: number): Element => {
    const title = tile.href ? h("a", { class: "m-bento-hit", href: tile.href }, tile.title as never)
      : tile.onClick ? h("button", { type: "button", class: "m-bento-hit", onClick: () => tile.onClick?.(tile) }, tile.title as never) : tile.title;
    const el = h(Card, {
      as: "article", "data-key": tile.id,
      class: () => cx("m-bento-tile", tile.media != null && "is-media", (tile.href || tile.onClick) && "is-link", live()?.id === tile.id && "is-resizing"),
      title: title ?? undefined, subtitle: tile.sub ?? undefined,
      ref: (x: HTMLElement) => {
        effect(() => { const s = spanOf(tile); setStyle(x, { "--m-bento-c": s.cols, "--m-bento-r": s.rows }); });
      },
      onKeyDown: (e: KeyboardEvent) => {
        // Shift + arrows on a tile in edit mode: its size (Space + arrows without Shift: its place, by sortable)
        if (!editing() || !e.shiftKey || e.target !== e.currentTarget) return;
        const s = parseSpan(tile.span), fwd = dir() === "rtl" ? "ArrowLeft" : "ArrowRight", back = dir() === "rtl" ? "ArrowRight" : "ArrowLeft";
        const d = e.key === fwd ? [1, 0] : e.key === back ? [-1, 0] : e.key === "ArrowDown" ? [0, 1] : e.key === "ArrowUp" ? [0, -1] : null;
        if (!d) return;
        e.preventDefault();
        resize(tile.id, s.cols + (d[0] as number), s.rows + (d[1] as number));
      },
    },
    tile.media != null ? h("div", { class: "m-bento-media", "aria-hidden": "true" }, tile.media as never) : null,
    tile.icon ? icon(tile.icon, "m-bento-icon") : null,
    props.render ? props.render(tile, i) : tile.body != null ? h("div", { class: "m-bento-body" }, tile.body as never) : null,
    () => (editing() ? handle(tile) : null));
    return withColor(el as Element, tile.color);
  };

  root = h("div", {
    class: () => cx("m-bento", val(props.dense) !== false && "is-dense", editing() && "is-editing", hoverKind() === "lift" && "m-bento-lift", val(props.class)),
    role: "group", "aria-label": () => L().grid ?? t`Tiles`,
  }, () => tiles().map((tile, i) => tileEl(tile, i))) as HTMLElement;

  function hoverKind(): string { const v = props.hover; return typeof v === "function" ? "own" : v === false || v === "none" || still(props.motion) ? "none" : v ?? "lift"; }

  // sizes: columns from the width, row height and gap as custom properties
  effect(() => setStyle(root, { "--m-bento-cols": cols(), "--m-bento-row": `${val(props.rowHeight) ?? 150}px`, "--m-bento-gap": `${val(props.gap) ?? 12}px` }));
  const fit = (w: number): void => {
    const c = val(props.columns);
    cols.set(typeof c === "number" ? Math.max(1, c) : bentoColumns(w, val(props.minWidth) ?? 180, val(props.gap) ?? 12));
  };
  effect(() => { const c = val(props.columns); if (typeof c === "number") cols.set(Math.max(1, c)); });
  observeSize(root, (s) => untrack(() => fit(s.width)));

  // edit mode: reorder with the sortable behavior (pointer and keyboard)
  effect(() => {
    if (!editing()) return;
    const off = sortable(root, {
      axis: "grid", items: ".m-bento-tile", motion: props.motion, hold: 250,
      labels: { hint: L().hint ?? t`Space and the arrow keys move this tile; Shift and the arrow keys resize it.` },
      onDrop: (d) => commit(reorder(untrack(tiles), d.fromIndex, d.index)),
    });
    onCleanup(() => { off(); for (const x of root.querySelectorAll(".m-bento-tile")) x.removeAttribute("aria-description"); });
  });

  // hover: lift is CSS (duration tokens); tilt is the motion gesture, loaded when asked for; or your own
  effect(() => {
    const v = props.hover, kind = hoverKind();
    tiles();
    if (kind !== "tilt" && kind !== "own") return;
    let offs: (() => void)[] = [], gone = false;
    queueMicrotask(() => {
      const els = [...root.querySelectorAll<HTMLElement>(".m-bento-tile")];
      if (kind === "own") offs = els.map((x) => (v as (el: HTMLElement) => (() => void) | void)(x) ?? (() => {}));
      else void import("../../../motion/gestures.ts").then((m) => { if (!gone) offs = els.map((x) => m.tilt(x, { max: 6 })); });
    });
    onCleanup(() => { gone = true; for (const f of offs) f(); });
  });

  // entrance: once, when the grid is first seen, the tiles come in one after another
  const r = props.reveal;
  if (r !== false && r !== "none" && !still(props.motion)) {
    root.classList.add("is-waiting");
    let done = false;
    whenVisible(root, (on) => {
      if (!on || done) return;
      done = true;
      // the tiles are drawn by then (a microtask after the grid is placed)
      queueMicrotask(() => {
        const els = [...root.querySelectorAll<HTMLElement>(".m-bento-tile")], each = props.stagger ?? 60;
        els.forEach((el, i) => {
          if (typeof r === "function") { r(el, i); return; }
          const frames = r === "pop" ? motionPreset("pop") : REVEAL[r ?? "rise"] ?? REVEAL["rise"];
          play(el, frames as Keyframe[], { duration: 460, delay: i * each, easing: "expo", fill: "backwards" });
        });
        root.classList.remove("is-waiting");
      });
    }, { threshold: 0.1 });
  }

  return h("div", { class: "m-bento-wrap" }, root, h("span", { class: "m-sr-only m-bento-said", "aria-live": "polite" }, said)) as HTMLElement;
}
