// TextOnPath (march/text): text set along a curve (an arc, a wave, a circle, a line or your own SVG path). It can slide
// into place, flow along the path like a ticker, or spin around a circle (a badge, a stamp, a "scroll down" ring).
// The text is real SVG text (selectable, sharp at any size) with one accessible name; the movement runs on the motion
// engine (the offset as a value, the circle's spin as a transform), so reduced motion and "pause all" reach it.
import "./text-on-path.css";
import { effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h, SVG_TAGS } from "../../../dom/h.ts";
import { val, clamp, cx, uid, isRtl, type MaybeFn, type ClassProp } from "../../../core/util.ts";
import { still } from "../../../motion/engine/parts.ts";
import { play, type Played } from "../../../motion/play.ts";
import { animateValue } from "../../../motion/engine/value.ts";
import type { Playback } from "../../../motion/engine/playback.ts";

SVG_TAGS.add("textPath");

/** Built-in shapes, or your own path data ("M… C…") in the box's units. */
export type TextPathShape = "arc" | "wave" | "circle" | "line" | (string & {});
/** How it moves: slide in once (default), flow along the path forever, spin (circle), or none. */
export type TextPathAnimation = "enter" | "flow" | "spin" | "none";

export interface TextOnPathProps {
  /** The text. @tr Metin. */
  text: MaybeFn<string>;
  /** "arc" (default), "wave", "circle", "line" or your own SVG path data in the box's units. @tr "arc" (varsayılan), "wave", "circle", "line" ya da kutunun birimlerinde kendi SVG yol verin. */
  shape?: MaybeFn<TextPathShape | undefined>;
  /** How much an arc or a wave bends, -1 to 1 (negative: the other way). Default 0.5. @tr Yayın ya da dalganın ne kadar büküldüğü, -1 ile 1 arası (eksi: öbür yöne). Varsayılan 0.5. */
  bend?: MaybeFn<number | undefined>;
  /** Width of the drawing box (SVG units, default 400; a circle uses the smaller side). @tr Çizim kutusunun genişliği (SVG birimi, varsayılan 400; daire küçük kenarı kullanır). */
  width?: number | undefined;
  /** Height of the drawing box (default: 160, a circle 400). @tr Çizim kutusunun yüksekliği (varsayılan 160, daire 400). */
  height?: number | undefined;
  /** Font size in the box's units (default 28). @tr Kutunun birimlerinde yazı boyutu (varsayılan 28). */
  fontSize?: MaybeFn<number | undefined>;
  /** Where the text sits on the path: start, middle (default), end. @tr Metnin yoldaki yeri: start, middle (varsayılan), end. */
  align?: MaybeFn<"start" | "middle" | "end" | undefined>;
  /** Repeat the text this many times (a circle badge: 2–3), joined by `separator`. @tr Metni bu kadar tekrarla (daire rozet: 2–3), `separator` ile birleşir. */
  repeat?: MaybeFn<number | undefined>;
  /** Between repeats (default " • "). @tr Tekrarlar arası (varsayılan " • "). */
  separator?: MaybeFn<string | undefined>;
  /** "enter" (default: slides into place once), "flow" (moves along the path like a ticker), "spin" (turns, best on a circle), "none". @tr "enter" (varsayılan: bir kez yerine kayar), "flow" (bant gibi yol boyunca akar), "spin" (döner, en iyi dairede), "none". */
  animation?: MaybeFn<TextPathAnimation | undefined>;
  /** One flow or one turn, ms (default 14000); the entrance, ms (default 1100). @tr Bir akış ya da bir tur, ms (varsayılan 14000); giriş, ms (varsayılan 1100). */
  duration?: MaybeFn<number | undefined>;
  /** Flow or spin the other way. @tr Akış ya da dönüş öbür yöne. */
  reverse?: MaybeFn<boolean | undefined>;
  /** Draw the path itself as a faint guide line. @tr Yolun kendisini soluk bir kılavuz çizgi olarak çizer. */
  showPath?: MaybeFn<boolean | undefined>;
  /** Accessible name (default: the text). @tr Erişilebilir ad (varsayılan: metin). */
  label?: MaybeFn<string | undefined>;
  /** false (or reduced motion) keeps it still. @tr false (ya da azaltılmış hareket) durgun tutar. */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

/** Path data of a built-in shape in a w × h box (bend -1…1). */
export function textPathD(shape: TextPathShape, w: number, hgt: number, bend = 0.5): string {
  const b = clamp(bend, -1, 1), pad = 8, mid = hgt / 2;
  if (shape === "circle") {
    const r = Math.min(w, hgt) / 2 - pad * 3, cx = w / 2, cy = hgt / 2;
    return `M ${cx - r} ${cy} a ${r} ${r} 0 1 1 ${2 * r} 0 a ${r} ${r} 0 1 1 ${-2 * r} 0`;
  }
  if (shape === "line") return `M ${pad} ${mid + 10} L ${w - pad} ${mid + 10}`;
  if (shape === "wave") {
    const a = b * (hgt / 2 - pad * 2), q = (w - 2 * pad) / 4;
    return `M ${pad} ${mid} C ${pad + q} ${mid - a} ${pad + q} ${mid - a} ${pad + 2 * q} ${mid} S ${pad + 3 * q + q} ${mid + a} ${w - pad} ${mid}`;
  }
  if (shape === "arc") {
    const a = b * (hgt - pad * 4), base = b >= 0 ? hgt - pad * 2 : pad * 2 + 20;
    return `M ${pad} ${base} Q ${w / 2} ${base - 2 * a} ${w - pad} ${base}`;
  }
  return shape;
}

/** `<TextOnPath text="MARCH • TEXT • " shape="circle" repeat={2} animation="spin" />` — text along a curve. */
export function TextOnPath(props: TextOnPathProps): Element {
  const id = uid("m-tpath");
  const shape = (): TextPathShape => val(props.shape) ?? "arc";
  const w = props.width ?? 400;
  const hgt = (): number => props.height ?? (shape() === "circle" ? 400 : 160);
  const text = (): string => {
    const t = String(val(props.text) ?? ""), n = Math.max(1, Math.round(val(props.repeat) ?? 1));
    return n > 1 ? Array.from({ length: n }, () => t).join(val(props.separator) ?? " • ") + (shape() === "circle" ? val(props.separator) ?? " • " : "") : t;
  };
  const align = (): "start" | "middle" | "end" => val(props.align) ?? (shape() === "circle" ? "start" : "middle");
  const home = (): number => ({ start: 0, middle: 50, end: 100 })[align()];
  let tp!: SVGElement, spinner!: SVGElement, root!: HTMLElement;
  let moving: Playback | Played | null = null;
  const setOffset = (v: number): void => tp.setAttribute("startOffset", `${v.toFixed(2)}%`);
  const halt = (): void => { moving?.cancel(); moving = null; };
  onCleanup(halt);

  root = h("span", {
    class: () => cx("m-tpath", `m-tpath-${shape() === "circle" || shape() === "arc" || shape() === "wave" || shape() === "line" ? shape() : "custom"}`, val(props.class)),
    role: "img", "aria-label": () => val(props.label) ?? String(val(props.text) ?? ""),
  },
  h("svg", { class: "m-tpath-svg", viewBox: () => `0 0 ${w} ${hgt()}`, "aria-hidden": "true", focusable: "false" },
    h("g", { class: "m-tpath-spin", ref: (x: SVGElement) => { spinner = x; } },
      h("path", { id, class: () => cx("m-tpath-guide", val(props.showPath) && "is-shown"), d: () => textPathD(shape(), w, hgt(), val(props.bend) ?? 0.5) }),
      h("text", { class: "m-tpath-text", "font-size": () => String(val(props.fontSize) ?? 28), direction: () => (root && isRtl(root) ? "rtl" : null) },
        h("textPath", { href: `#${id}`, "text-anchor": align, ref: (x: SVGElement) => { tp = x; } }, text))))) as HTMLElement;
  // place it and start the chosen movement whenever something it depends on changes
  effect(() => {
    const a = val(props.animation) ?? "enter", d = val(props.duration), rev = !!val(props.reverse), off = still(props.motion);
    shape(); align(); text();
    untrack(() => {
      halt();
      spinner.style.removeProperty("transform");
      setOffset(home());
      if (off || a === "none") return;
      if (a === "spin") {
        const s = rev ? -1 : 1;
        moving = play(spinner, [{ transform: "rotate(0deg)" }, { transform: `rotate(${360 * s}deg)` }], { duration: d ?? 14000, easing: "linear", iterations: Infinity, fill: "none" });
      } else if (a === "flow") {
        const [from, to] = rev ? [-100, 100] : [100, -100];
        moving = animateValue(from, to, { duration: d ?? 14000, easing: "linear", iterations: Infinity, onUpdate: setOffset });
      } else {
        const h0 = home(), from = h0 + (rev ? -30 : 30);
        tp.style.setProperty("opacity", "0");
        moving = animateValue(from, h0, { duration: d ?? 1100, easing: "expo", onUpdate: (v) => { setOffset(v); tp.style.setProperty("opacity", String(Math.min(1, Math.abs(v - from) / 12))); } });
        void moving.finished.then(() => tp.style.removeProperty("opacity"));
      }
    });
  });

  return root;
}
