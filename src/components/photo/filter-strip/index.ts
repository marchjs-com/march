// FilterStrip (march/photo): pick a look (filter) from live thumbnails of your own photo. Folder:
// src/components/photo/filter-strip/.
//   <FilterStrip source={raster} bind:value={$look} bind:strength={$amount} onPreview={(l) => $hover = l} />
//   doc.replace(look($look, $amount / 100))
// Each thumbnail is the photo run through that look (march/image render), drawn once, lazily, when it scrolls into view;
// they fade in as they are ready. Hover or focus previews a look (onPreview: the editor shows it live), a press or
// Enter picks it; the ring glides to the picked one. The strength slider (AdjustSlider) sets how much of it is applied.
import "./filter-strip.css";
import { signal, computed, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { cx, val, uid, later, setStyle, type ClassProp, type MaybeFn, type Handler } from "../../../core/util.ts";
import { locked, isActivateKey } from "../../../ui/behave.ts";
import { roving } from "../../../ui/focus.ts";
import { observeSize, whenVisible, scrollIntoArea } from "../../../ui/observe.ts";
import { model, live, type ControlProps } from "../../../forms/util.ts";
import { slidingIndicator } from "../../../motion/engine/indicator.ts";
import { still } from "../../../motion/engine/parts.ts";
import { play } from "../../../motion/play.ts";
import { AdjustSlider } from "../adjust-slider/index.ts";
import { raster as newRaster, resample, drawRaster, toLinear, type Raster } from "../../../image/raster.ts";
import { render } from "../../../image/pipeline.ts";
import { LOOKS, type Look } from "../../../image/looks.ts";
import tr from "./tr.ts";

messages("tr", tr);

export type { Look };

export interface FilterStripProps extends ControlProps<string | null> {
  /** The looks offered (default LOOKS from march/image/looks). @tr Sunulan görünümler (varsayılan march/image/looks içindeki LOOKS). */
  looks?: MaybeFn<readonly Look[] | undefined>;
  /** The photo the thumbnails show (a Raster; without it a colour swatch shows each look). @tr Küçük resimlerin gösterdiği fotoğraf (bir Raster; yoksa her görünümü bir renk örneği gösterir). */
  source?: MaybeFn<Raster | null | undefined>;
  /** How much of the look is applied, 0–100 (default 100); `bind:strength` writes it back. @tr Görünümün ne kadar uygulandığı, 0–100 (varsayılan 100); `bind:strength` geri yazar. */
  strength?: MaybeFn<number | undefined>;
  /** Writes the strength back (set by `bind:strength`). @tr Gücü geri yazar (`bind:strength` bunu verir). */
  setStrength?: ((v: number) => void) | undefined;
  /** Called on every strength change. @tr Her güç değişikliğinde çağrılır. */
  onStrength?: Handler<[v: number]> | undefined;
  /** Called with the look under the pointer or focus (null when it leaves): show it live. @tr İşaretçinin ya da odağın üzerindeki görünümle çağrılır (ayrılınca null): canlı gösterin. */
  onPreview?: Handler<[look: Look | null]> | undefined;
  /** Thumbnail size in px (default 72). @tr Küçük resim boyutu, px (varsayılan 72). */
  thumbSize?: MaybeFn<number | undefined>;
  /** "strip" (default: one scrolling row) or "grid" (wrapping rows). @tr "strip" (varsayılan: kayan tek sıra) ya da "grid" (satır kıran ızgara). */
  layout?: MaybeFn<"strip" | "grid" | undefined>;
  /** The strength slider under the thumbnails while a look is picked (default true). @tr Bir görünüm seçiliyken küçük resimlerin altındaki güç kaydırıcısı (varsayılan true). */
  slider?: MaybeFn<boolean | undefined>;
  /** The "Original" item first (value null; default true). @tr Başta "Orijinal" öğesi (değer null; varsayılan true). */
  original?: MaybeFn<boolean | undefined>;
  /** `false` turns the ring glide and the thumbnail fade off (reduced motion does too). @tr `false` halka kaymasını ve küçük resim belirmesini kapatır (azaltılmış hareket de kapatır). */
  motion?: MaybeFn<boolean | undefined>;
  /** Own texts; `looks` renames looks by id. @tr Kendi metinlerin; `looks` görünümleri kimliğe göre yeniden adlandırır. */
  labels?: { list?: string; original?: string; strength?: string; looks?: Readonly<Record<string, string>> } | undefined;
  /** Extra classes on the root element. @tr Kök öğeye eklenen ek sınıflar. */
  class?: ClassProp;
}

/** A square, centred cut of a raster at `px` × `px` (thumbnails). */
export function thumbOf(r: Raster, px: number): Raster {
  const s = Math.min(r.width, r.height), x0 = Math.floor((r.width - s) / 2), y0 = Math.floor((r.height - s) / 2);
  const sq = newRaster(s, s, r.space);
  for (let y = 0; y < s; y++) sq.data.set(r.data.subarray(((y0 + y) * r.width + x0) * 4, ((y0 + y) * r.width + x0 + s) * 4), y * s * 4);
  return s > px ? resample(sq, px, px) : sq;
}

/** A colour swatch (hues across, light to dark down) that shows what a look does when there is no photo. */
export function swatch(px = 48): Raster {
  const r = newRaster(px, px);
  for (let y = 0, i = 0; y < px; y++) for (let x = 0; x < px; x++, i += 4) {
    const hue = (x / px) * 6, l = 0.85 - (y / px) * 0.7, c = 0.55 * (1 - Math.abs(2 * l - 1)), k = c * (1 - Math.abs((hue % 2) - 1));
    const [a, b, d] = hue < 1 ? [c, k, 0] : hue < 2 ? [k, c, 0] : hue < 3 ? [0, c, k] : hue < 4 ? [0, k, c] : hue < 5 ? [k, 0, c] : [c, 0, k];
    const m = l - c / 2;
    r.data[i] = toLinear(a + m); r.data[i + 1] = toLinear(b + m); r.data[i + 2] = toLinear(d + m); r.data[i + 3] = 1;
  }
  return r;
}

/** `<FilterStrip source={raster} bind:value={$look} />` */
export function FilterStrip(props: FilterStripProps): Element {
  const [get, set] = model<string | null>(props, null);
  const id = uid("m-fs");
  const L = (): NonNullable<FilterStripProps["labels"]> => props.labels ?? {};
  const ro = (): boolean => locked(props);
  const grid = (): boolean => val(props.layout) === "grid";
  const size = (): number => val(props.thumbSize) ?? 72;
  const localStrength = signal(100);
  const strength = (): number => val(props.strength) ?? localStrength();
  const setStrength = (v: number): void => { localStrength.set(v); props.setStrength?.(v); props.onStrength?.(v); };
  const looks = (): readonly Look[] => val(props.looks) ?? LOOKS;
  const nameOf = (l: Look | null): string => (l ? L().looks?.[l.id] ?? t(l.label) : L().original ?? t`Original`);
  // the items: "Original" (null) first, then each look
  const items = computed((): (Look | null)[] => [...(val(props.original) === false ? [] : [null]), ...looks()]);

  // ------------------------------------------------------------------ thumbnails: one small raster, each look drawn once when visible
  const thumb = computed(() => {
    const px = Math.round(size() * Math.min(2, globalThis.devicePixelRatio || 1));
    const src = val(props.source);
    return src ? thumbOf(src, px) : swatch(Math.min(px, 64));
  });
  const queue: (() => void)[] = [];
  let pumping = false;
  const pump = (): void => {
    const job = queue.shift();
    if (!job) { pumping = false; return; }
    job();
    later(pump, 0);
  };
  const enqueue = (job: () => void): void => { queue.push(job); if (!pumping) { pumping = true; later(pump, 0); } };

  const canvasFor = (l: Look | null): HTMLCanvasElement => {
    const c = h("canvas", { class: "m-fs-canvas", "aria-hidden": "true" }) as HTMLCanvasElement;
    let visible = false, drawnFor: Raster | null = null;
    const paint = (): void => {
      const r = untrack(thumb);
      if (!visible || drawnFor === r) return;
      drawnFor = r;
      try { drawRaster(l ? render(r, l.ops) : r, c); } catch { /* no canvas */ }
      c.classList.add("is-ready");
      if (!still(props.motion)) play(c, { opacity: [0, 1] }, { duration: 260, easing: "out" });
    };
    whenVisible(c, (v) => { visible = v; if (v) enqueue(paint); });
    effect(() => { thumb(); untrack(() => { if (visible) enqueue(paint); }); });
    return c;
  };

  // ------------------------------------------------------------------ the listbox: roving focus, preview, pick
  const pick = (l: Look | null): void => { if (ro()) return; set(l ? l.id : null); };
  const preview = (l: Look | null): void => { props.onPreview?.(l); };
  const isOn = (l: Look | null): boolean => (l ? l.id : null) === get();
  const ring = h("span", { class: "m-fs-ring", "aria-hidden": "true" }) as HTMLElement;
  const trackEl = h("div", {
    class: "m-fs-track", role: "listbox", "aria-orientation": () => (grid() ? null : "horizontal"),
    "aria-label": () => L().list ?? t`Filters`, "aria-disabled": () => (props.disabled ? "true" : null), "aria-readonly": () => (props.readonly ? "true" : null),
    onKeyDown: (e: KeyboardEvent) => {
      const opts = [...trackEl.querySelectorAll<HTMLElement>("[role=option]")];
      if (isActivateKey(e)) { const i = opts.indexOf(e.target as HTMLElement); if (i >= 0) { e.preventDefault(); pick(items.peek()[i]!); } return; }
      roving(e, opts, { horizontal: !grid() || e.key === "ArrowLeft" || e.key === "ArrowRight" });
    },
    onPointerLeave: () => preview(null),
    onFocusOut: (e: FocusEvent) => { if (!trackEl.contains(e.relatedTarget as Node | null)) preview(null); },
  }, ring, () => items().map((l, i) => {
    const name = (): string => nameOf(l);
    return h("div", {
      id: `${id}-${l ? l.id : "original"}`, role: "option", class: () => cx("m-fs-item", isOn(l) && "is-on"),
      "aria-selected": () => String(isOn(l)),
      tabindex: () => (isOn(l) || (i === 0 && !items().some(isOn)) ? "0" : "-1"),
      onClick: () => pick(l), onPointerEnter: () => preview(l), onFocus: () => preview(l),
    }, h("span", { class: "m-fs-thumb" }, canvasFor(l)), h("span", { class: "m-fs-name" }, name));
  })) as HTMLElement;
  const scroller = h("div", { class: "m-fs-scroll" }, trackEl) as HTMLElement;

  // ANIMATE the ring to the picked thumbnail (the shared sliding indicator; its line is set here for the grid)
  const ind = slidingIndicator(ring, trackEl, { motion: () => val(props.motion), stretch: false });
  const place = (move: boolean): void => {
    const on = trackEl.querySelector<HTMLElement>(".m-fs-item.is-on .m-fs-thumb");
    // read before writing (one layout); the track is the thumbnails' offset parent
    const top = on?.offsetTop ?? 0, hh = on?.offsetHeight ?? 0;
    ind.moveTo(on, !move);
    if (on) { setStyle(ring, { top: `${top}px`, height: `${hh}px` }); scrollIntoArea(on.parentElement, scroller, { smooth: move && !still(props.motion) }); }
  };
  effect(() => { get(); items(); grid(); size(); queueMicrotask(() => place(true)); });
  observeSize(trackEl, () => { ind.reset(); place(false); });

  const root = h("div", { class: () => cx("m-fs", grid() ? "m-fs-grid" : "m-fs-strip", ro() && "is-locked", val(props.class)) },
  scroller,
  () => (get() != null && val(props.slider) !== false ? h(AdjustSlider, {
    class: "m-fs-strength", label: L().strength ?? t`Strength`, min: 0, max: 100, step: 1, default: 100, centered: false, unit: "%",
    value: live(strength), onChange: (v: number) => setStrength(v), disabled: live(() => props.disabled), readonly: live(() => props.readonly), motion: () => val(props.motion),
  }) : null)) as HTMLElement;
  effect(() => setStyle(root, { "--m-fs-size": `${size()}px` }));
  return root;
}
