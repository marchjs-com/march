// CountdownOverlay (march/capture): big animated numbers over a viewfinder: a self-timer shot, a photo booth, "starting
// soon". Each new `count` pops in (or fades, flips, or plays an animation of yours such as one from march/motion/text),
// an optional ring of ticks drains through the second and a white flash goes off when it reaches 0. `null` hides it.
// The parent must be positioned. countdown(3, { onTick }) runs the numbers for you.
import "./countdown-overlay.css";
import { effect, onCleanup, getOwner } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { val, cx, later, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { play, type Played } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import type { TextAnimation } from "../../../motion/text/core.ts";

/** How a new number comes in: a built-in name, "none", or your own (el, { duration }) → an animation. @tr Yeni sayının nasıl geldiği: yerleşik bir ad, "none" ya da kendi (el, { duration }) → animasyonun. */
export type CountdownAnimation = "pop" | "fade" | "flip" | "none" | ((el: HTMLElement, opts: { duration: number }) => TextAnimation | Played | void);

export interface CountdownOverlayProps {
  /** The number shown; each change animates it in. 0 = done (the flash), null = hidden. @tr Gösterilen sayı; her değişimde canlanarak gelir. 0 = bitti (flaş), null = gizli. */
  count: MaybeFn<number | null | undefined>;
  /** Text under the number ("Smile!"), or a node; false / empty = none. @tr Sayının altındaki metin ("Gülümse!") ya da bir düğüm; false / boş = yok. */
  label?: MaybeFn<string | Node | false | null | undefined>;
  /** How a number comes in: "pop" (default), "fade", "flip", "none" or a function (a text animation from march/motion/text…). @tr Sayının nasıl geldiği: "pop" (varsayılan), "fade", "flip", "none" ya da bir işlev (march/motion/text'ten bir metin animasyonu…). */
  animation?: MaybeFn<CountdownAnimation | undefined>;
  /** A ring of ticks that drains during each step. @tr Her adımda boşalan bir çentik halkası. */
  ring?: MaybeFn<boolean | undefined>;
  /** A white flash when the count reaches 0. @tr Sayım 0'a ulaşınca beyaz bir flaş. */
  flash?: MaybeFn<boolean | undefined>;
  /** ms of one step (the ring drains in it). Default 1000. @tr Bir adımın süresi, ms (halka bu sürede boşalır). Varsayılan 1000. */
  interval?: MaybeFn<number | undefined>;
  /** A dark veil behind the number so it reads on any picture. Default true. @tr Sayının her görüntüde okunması için arkasında koyu bir tül. Varsayılan true. */
  veil?: MaybeFn<boolean | undefined>;
  /** false / "none": numbers, ring and flash do not move (reduced motion does the same). @tr false / "none": sayılar, halka ve flaş hareket etmez (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra class on the overlay. @tr Katmana eklenen sınıf. */
  class?: ClassProp;
}

const TICKS = 12;

function enter(el: HTMLElement, kind: CountdownAnimation, duration: number): void {
  if (typeof kind === "function") { kind(el, { duration }); return; }
  if (kind === "none") return;
  const frames = kind === "fade" ? { opacity: [0, 1] }
    : kind === "flip" ? { opacity: [0, 1, 1], transform: ["perspective(40em) rotateX(-95deg)", "perspective(40em) rotateX(12deg)", "perspective(40em) rotateX(0deg)"] }
    : { opacity: [0, 1, 1], transform: ["scale(2.2)", "scale(.92)", "scale(1)"] };
  play(el, frames, { duration, easing: kind === "fade" ? "out" : "expo" });
}

/** `<CountdownOverlay count={$n} label="Smile!" ring flash />` over a positioned viewfinder. */
export function CountdownOverlay(props: CountdownOverlayProps): Element {
  const num = h("span", { class: "m-countdown-num", "aria-hidden": "true" }) as HTMLElement;
  const live = h("span", { class: "m-sr-only", "aria-live": "polite", "aria-atomic": "true" }) as HTMLElement;
  const ticks = Array.from({ length: TICKS }, (_, i) => {
    const a = (i / TICKS) * Math.PI * 2;
    return h("line", { class: "m-countdown-tick", x1: 50 + Math.sin(a) * 40, y1: 50 - Math.cos(a) * 40, x2: 50 + Math.sin(a) * 46, y2: 50 - Math.cos(a) * 46 }) as SVGElement;
  });
  const ring = h("svg", { class: "m-countdown-ring", viewBox: "0 0 100 100", "aria-hidden": "true", focusable: "false", hidden: () => !val(props.ring) }, ...ticks);
  const flashEl = h("span", { class: "m-countdown-flash", "aria-hidden": "true" }) as HTMLElement;
  const label = (): unknown => { const l = val(props.label); return l == null || l === false || l === "" ? null : h("span", { class: "m-countdown-label" }, l); };
  const shown = (): boolean => { const n = val(props.count); return n != null && n > 0; };

  let prev: number | null | undefined;
  effect(() => {
    const n = val(props.count);
    if (n === prev) return;
    const was = prev;
    prev = n;
    const quiet = still(props.motion), step = Math.max(200, val(props.interval) ?? 1000);
    if (n == null || n <= 0) {
      num.textContent = ""; live.textContent = "";
      if (n === 0 && was != null && was !== 0 && val(props.flash) && !quiet) play(flashEl, { opacity: [0, 0.95, 0] }, { duration: 520, easing: "out" });
      return;
    }
    num.textContent = String(n); live.textContent = String(n);
    if (quiet) return;
    enter(num, val(props.animation) ?? "pop", Math.min(560, step * 0.6));
    if (val(props.ring)) ticks.forEach((tk, i) => play(tk, { opacity: [1, 1, 0.18] }, { duration: step / TICKS, delay: (i * step) / TICKS, easing: "out" }));
  });

  return h("div", {
    class: () => cx("m-countdown", val(props.veil) !== false && "is-veiled", shown() && "is-on", val(props.class)),
    role: "timer",
  }, flashEl, h("div", { class: "m-countdown-center", hidden: () => !shown() }, ring, num, label), live);
}

/**
 * Count down from `from` to 0: `onTick(n)` at once with `from`, then every `interval` ms (default 1000) down to 0.
 * Resolves true at 0, false when `signal` aborts (or the owner that started it goes away).
 * @tr `from`'dan 0'a geri say: `onTick(n)` hemen `from` ile, sonra her `interval` ms'de (varsayılan 1000) 0'a dek.
 * 0'da true, `signal` iptal edince (ya da başlatan sahip kalkınca) false ile çözülür.
 */
export function countdown(from: number, opts: { onTick(n: number): void; interval?: number | undefined; signal?: AbortSignal | undefined }): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    let n = Math.max(0, Math.floor(from)), id: ReturnType<typeof setTimeout> | undefined, done = false;
    const finish = (ok: boolean): void => { if (done) return; done = true; clearTimeout(id); opts.signal?.removeEventListener("abort", abort); resolve(ok); };
    const abort = (): void => finish(false);
    if (opts.signal?.aborted) { finish(false); return; }
    opts.signal?.addEventListener("abort", abort);
    if (getOwner()) onCleanup(abort);
    const tick = (): void => {
      if (done) return;
      opts.onTick(n);
      if (n <= 0) { finish(true); return; }
      n--;
      id = later(tick, opts.interval ?? 1000);
    };
    tick();
  });
}
