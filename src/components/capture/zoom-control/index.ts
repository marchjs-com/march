// ZoomControl (march/capture): a camera's zoom pills (.5 · 1× · 2 · 3). A tap jumps to a level with a little pop; press
// and drag on the pills opens a fine dial (a ruler that slides under a needle, log scale, the drag behavior), and the
// dial is a keyboard slider too. The active pill shows the exact value ("2.4×"). pinchZoom(el, …) adds the two-finger
// pinch to a viewfinder.
import "./zoom-control.css";
import { signal, computed } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, locale, messages } from "../../../core/i18n.ts";
import { val, cx, clamp, on, isRtl, type MaybeFn, type ClassProp, type Handler } from "../../../ui/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { pointerDrag, draggable, arrowStep } from "../../../behaviors/drag/index.ts";
import { getOwner, onCleanup } from "../../../core/reactive.ts";
import tr from "./tr.ts";

messages("tr", tr);

export interface ZoomControlProps {
  /** The zoom now (1 = no zoom). @tr Şu anki yakınlaştırma (1 = yok). */
  value: MaybeFn<number | undefined>;
  /** Called with the new zoom (tap, dial, keys). @tr Yeni yakınlaştırmayla çağrılır (dokunuş, kadran, tuşlar). */
  onChange?: Handler<[value: number]> | undefined;
  /** The pills. Default [0.5, 1, 2, 3] (those within min / max). @tr Hap düğmeler. Varsayılan [0.5, 1, 2, 3] (min / max içindekiler). */
  levels?: MaybeFn<readonly number[] | undefined>;
  /** Lowest zoom. Default the first level. @tr En düşük yakınlaştırma. Varsayılan ilk düzey. */
  min?: MaybeFn<number | undefined>;
  /** Highest zoom. Default 10. @tr En yüksek yakınlaştırma. Varsayılan 10. */
  max?: MaybeFn<number | undefined>;
  /** Press and drag opens the fine dial. Default true. @tr Basıp sürüklemek ince ayar kadranını açar. Varsayılan true. */
  dial?: MaybeFn<boolean | undefined>;
  /** How a value is written. Default "2.5×" in the page's language. @tr Bir değerin yazılışı. Varsayılan sayfanın dilinde "2.5×". */
  format?: ((value: number) => string) | undefined;
  /** Accessible name of the group and the dial. Default "Zoom". @tr Grubun ve kadranın erişilebilir adı. Varsayılan "Zoom". */
  label?: MaybeFn<string | undefined>;
  /** false / "none": no pop, no dial glide (reduced motion does the same). @tr false / "none": zıplama ve kadran kayması yok (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra class. @tr Ek sınıf. */
  class?: ClassProp;
}

const PX = 120; // dial px per doubling
const round = (v: number): number => Math.round(v * 10) / 10;

/** "2.5×" in the page's language. @tr Sayfanın dilinde "2.5×". */
export const formatZoom = (v: number): string => `${new Intl.NumberFormat(locale(), { maximumFractionDigits: 1 }).format(round(v))}×`;

/** `<ZoomControl value={$zoom} onChange={(v) => { $zoom = v; void cam.zoom(v) }} />` */
export function ZoomControl(props: ZoomControlProps): Element {
  const lo = (): number => val(props.min) ?? Math.min(...(val(props.levels) ?? [0.5]));
  const hi = (): number => val(props.max) ?? 10;
  const levels = computed(() => (val(props.levels) ?? [0.5, 1, 2, 3]).filter((l) => l >= lo() - 1e-9 && l <= hi() + 1e-9));
  const value = (): number => clamp(val(props.value) ?? 1, lo(), hi());
  const fmt = (v: number): string => (props.format ?? formatZoom)(v);
  const short = (v: number): string => new Intl.NumberFormat(locale(), { maximumFractionDigits: 1 }).format(v).replace(/^0(?=\D)/, "");
  const active = (): number => { const ls = levels(), v = value(); let a = ls[0] ?? 1; for (const l of ls) if (l <= v + 0.05) a = l; return a; };
  const open = signal(false);
  const set = (v: number): void => { const n = round(clamp(v, lo(), hi())); if (n !== round(value())) props.onChange?.(n); };
  let dragged = false;

  // the fine dial: a log-scale ruler sliding under a fixed needle
  const ticks = (): Element[] => {
    const out: Element[] = [], a = lo(), b = hi();
    for (let v = Math.ceil(a * 10) / 10; v <= b + 1e-9; v = round(v + (v < 2 ? 0.1 : v < 5 ? 0.25 : 0.5))) {
      const major = levels().some((l) => Math.abs(l - v) < 1e-9) || Number.isInteger(v);
      out.push(h("span", { class: cx("m-zoom-tick", major && "is-major"), style: { "--m-zoom-x": `${Math.log2(v / a) * PX}px` } }, major ? h("span", { class: "m-zoom-tick-label" }, short(v)) : null));
    }
    return out;
  };
  const dial = h("div", {
    class: "m-zoom-dial", role: "slider", tabindex: () => (val(props.dial) === false ? -1 : 0), hidden: () => val(props.dial) === false,
    "aria-label": () => val(props.label) ?? t`Zoom`, "aria-valuemin": lo, "aria-valuemax": hi, "aria-valuenow": () => round(value()), "aria-valuetext": () => fmt(value()),
    onFocus: () => open.set(true), onBlur: () => open.set(false),
    onKeyDown: (e: KeyboardEvent) => {
      const s = arrowStep(e, isRtl(e.currentTarget as Element));
      if (!s) return;
      e.preventDefault();
      if (s.home) set(lo()); else if (s.end) set(hi()); else set(value() + (s.dx - s.dy) * 0.1);
    },
  },
  h("span", { class: "m-zoom-value", "aria-hidden": "true" }, () => fmt(value())),
  h("span", { class: "m-zoom-ruler", "aria-hidden": "true", style: () => ({ transform: `translateX(${-Math.log2(value() / lo()) * PX}px)` }) }, () => ticks()),
  h("span", { class: "m-zoom-needle", "aria-hidden": "true" }));

  const pills = h("div", {
    class: "m-zoom-pills",
    onPointerDown: (e: PointerEvent) => {
      dragged = false;
      if (val(props.dial) === false || (e.pointerType === "mouse" && e.button !== 0)) return;
      const start = value(), rtl = isRtl(e.currentTarget as Element);
      pointerDrag(e, {
        threshold: 6,
        onStart: () => { dragged = true; open.set(true); },
        onMove: (p) => set(start * 2 ** ((rtl ? -p.dx : p.dx) / PX)),
        onEnd: () => open.set(false),
      });
    },
  }, () => levels().map((l) => {
    const btn = h("button", {
      type: "button", class: () => cx("m-zoom-pill", active() === l && "is-on"),
      "aria-pressed": () => String(active() === l),
      "aria-label": () => fmt(l),
      onClick: () => {
        if (dragged) { dragged = false; return; }
        if (!still(props.motion)) play(btn, { transform: ["scale(1)", "scale(1.22)", "scale(1)"] }, { duration: 300, easing: "back" });
        set(l);
      },
    }, () => (active() === l ? fmt(value()) : short(l))) as HTMLElement;
    return btn;
  }));

  return h("div", {
    class: () => cx("m-zoom", open() && "is-open", still(props.motion) && "is-still", val(props.class)),
    role: "group", "aria-label": () => val(props.label) ?? t`Zoom`,
  }, dial, pills);
}

/**
 * Two-finger pinch on `el` changes the zoom: the distance between the fingers scales it from where the pinch began.
 * Returns the stop (also run with the current owner). Single-finger presses are left alone.
 * @tr `el` üstünde iki parmakla kıstırma yakınlaştırmayı değiştirir: parmaklar arası uzaklık, kıstırmanın başladığı
 * değeri ölçekler. Durdurmayı döndürür (geçerli sahiple de çalışır). Tek parmaklı basışlara dokunulmaz.
 */
export function pinchZoom(el: Element, o: { get(): number; set(v: number): void; min?: MaybeFn<number | undefined>; max?: MaybeFn<number | undefined> }): () => void {
  // one drag session per finger (the drag behavior owns every pointer session); two fingers scale by their spread
  const pts = new Map<number, [number, number]>();
  let pinch: { d: number; z: number } | null = null;
  const spread = (): number => { const [a, b] = [...pts.values()]; return a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0; };
  const lift = (e: PointerEvent): void => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; };
  const offs = [
    draggable(el, {
      threshold: 4, ignore: "button, a, input, [role=slider], [role=radio]",
      onPress: (e) => {
        if (e.pointerType !== "touch") return false;
        pts.set(e.pointerId, [e.clientX, e.clientY]);
        if (pts.size === 2) pinch = { d: spread() || 1, z: o.get() };
      },
      onMove: (p) => {
        const id = p.event?.pointerId;
        if (id != null) pts.set(id, [p.clientX, p.clientY]);
        if (pinch && pts.size >= 2 && pinch.d >= 10) o.set(round(clamp(pinch.z * (spread() / pinch.d), val(o.min) ?? 1, val(o.max) ?? 10)));
      },
    }),
    on<PointerEvent>(el, "pointerup", lift), on<PointerEvent>(el, "pointercancel", lift),
  ];
  (el as HTMLElement).style?.setProperty("touch-action", "none");
  const stop = (): void => { for (const f of offs) f(); pts.clear(); };
  if (getOwner()) onCleanup(stop);
  return stop;
}
