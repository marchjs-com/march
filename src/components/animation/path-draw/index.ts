// PathDraw (march/animation): line art that draws itself: a signature, a map route, a logo, a hand-drawn underline
// under a heading. The strokes draw in one after another (drawPath on the motion engine: normalized length, no
// measuring), the fill can fade in after them, and it can draw when it comes into view, on hover, on mount, on a signal,
// or loop (draw, hold, erase).
//
// READ prop paths | children (an <svg>), viewBox, stroke, width, fill, trigger, play, duration, stagger, easing, loop, label, onDone
// DERIVE the shapes (paths given, or path / line / polyline / polygon / circle / rect / ellipse in the child svg)
// OBSERVE visible (trigger "visible")
// ON hover-in (trigger "hover")
// ANIMATE drawPath (motion engine), fill fade (play); at the end at once under reduced motion
// EMIT onDone
// ROLE img (label) or decoration
import "./path-draw.css";
import { effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { val, cx, later, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { whenVisible } from "../../../ui/observe.ts";
import { drawPath } from "../../../motion/svg.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { vectorColor } from "../vector-player/format.ts";

/** One stroke: a path `d`, or `{ d, stroke, width, fill }`. @tr Bir çizgi: bir yol `d`'si ya da `{ d, stroke, width, fill }`. */
export type DrawStroke = string | { d: string; stroke?: string | undefined; width?: number | undefined; fill?: string | undefined };

export interface PathDrawProps {
  /** The strokes, drawn in order. @tr Sırayla çizilen çizgiler. */
  paths?: MaybeFn<readonly DrawStroke[] | undefined>;
  /** The drawing's box (default "0 0 100 100"). @tr Çizimin kutusu (varsayılan "0 0 100 100"). */
  viewBox?: MaybeFn<string | undefined>;
  /** Stroke colour: a theme token ("accent", "text", "cat-3") or a CSS colour (default "text"). @tr Çizgi rengi: bir tema belirteci ("accent", "text", "cat-3") ya da CSS rengi (varsayılan "text"). */
  stroke?: MaybeFn<string | undefined>;
  /** Stroke width in the box's units (default 2). @tr Kutunun birimiyle çizgi kalınlığı (varsayılan 2). */
  width?: MaybeFn<number | undefined>;
  /** A fill that fades in after the strokes (a token or colour); none by default. @tr Çizgilerden sonra beliren dolgu (belirteç ya da renk); varsayılan yok. */
  fill?: MaybeFn<string | undefined>;
  /** When it draws: "visible" (default: once in view), "mount", "hover" or "manual" (with `play`). @tr Ne zaman çizer: "visible" (varsayılan: görününce bir kez), "mount", "hover" ya da "manual" (`play` ile). */
  trigger?: "visible" | "mount" | "hover" | "manual" | undefined;
  /** Draws again each time this value changes (a counter or a boolean). @tr Bu değer her değiştiğinde yeniden çizer (sayaç ya da boolean). */
  play?: MaybeFn<unknown>;
  /** ms per stroke (default 1200). @tr Çizgi başına ms (varsayılan 1200). */
  duration?: MaybeFn<number | undefined>;
  /** ms between strokes (default 120). @tr Çizgiler arası ms (varsayılan 120). */
  stagger?: MaybeFn<number | undefined>;
  /** Easing (default "in-out"). @tr Yumuşatma (varsayılan "in-out"). */
  easing?: MaybeFn<string | undefined>;
  /** Draw, hold, erase, again (while on screen). @tr Çiz, bekle, sil, yeniden (ekrandayken). */
  loop?: MaybeFn<boolean | undefined>;
  /** What the drawing shows (else it is decoration). @tr Çizimin ne gösterdiği (yoksa süstür). */
  label?: MaybeFn<string | undefined>;
  /** Called when the drawing is complete. @tr Çizim tamamlanınca çağrılır. */
  onDone?: Handler<[]> | undefined;
  /** false / "none": shown drawn at once (reduced motion does the same). @tr false / "none": hemen çizilmiş gösterilir (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Your own <svg> instead of `paths`: its shapes are drawn. @tr `paths` yerine kendi <svg>'n: şekilleri çizilir. */
  children?: unknown;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

const SHAPES = "path, line, polyline, polygon, circle, rect, ellipse";

/** `<PathDraw paths={["M10 80 Q 50 10 90 80"]} stroke="accent" width={3} />` */
export function PathDraw(props: PathDrawProps): Element {
  const strokes = (): DrawStroke[] => [...(val(props.paths) ?? [])];
  const svg = (): unknown => {
    if (props.children != null) return props.children;
    return h("svg", { class: "m-draw-svg", viewBox: () => val(props.viewBox) ?? "0 0 100 100", fill: "none" },
      ...strokes().map((s) => {
        const o = typeof s === "string" ? { d: s } : s;
        const el = h("path", { d: o.d, "stroke-width": String(o.width ?? val(props.width) ?? 2), "stroke-linecap": "round", "stroke-linejoin": "round", class: "m-draw-stroke" }) as SVGElement;
        el.style.setProperty("stroke", vectorColor(o.stroke ?? val(props.stroke) ?? "text") ?? "currentColor");
        el.style.setProperty("fill", vectorColor(o.fill ?? val(props.fill)) ?? "none");
        if (o.fill ?? val(props.fill)) el.style.setProperty("fill-opacity", "0");
        return el;
      }));
  };
  const box = h("div", {
    class: () => cx("m-draw", val(props.class)), role: () => (val(props.label) ? "img" : null),
    "aria-label": () => val(props.label) ?? null, "aria-hidden": () => (val(props.label) ? null : "true"),
    onPointerEnter: () => { if (props.trigger === "hover") run(); },
  }, svg) as HTMLElement;
  const shapes = (): SVGElement[] => Array.from(box.querySelectorAll<SVGElement>(SHAPES));
  let runs = 0, stopLoop: ReturnType<typeof setTimeout> | undefined;
  const run = (): void => {
    const els = shapes(), id = ++runs;
    if (!els.length) return;
    const filled = els.filter((e) => e.style.getPropertyValue("fill-opacity") !== "" || e.getAttribute("fill") && e.getAttribute("fill") !== "none");
    if (still(props.motion)) { drawPath(els, { duration: 0 }); for (const e of filled) e.style.setProperty("fill-opacity", "1"); props.onDone?.(); return; }
    for (const e of filled) e.style.setProperty("fill-opacity", "0");
    const dur = val(props.duration) ?? 1200, gap = val(props.stagger) ?? 120;
    const pb = drawPath(els, { duration: dur, stagger: gap, easing: val(props.easing) ?? "in-out" });
    void pb.finished.then(() => {
      if (id !== runs) return;
      for (const e of filled) { e.style.setProperty("fill-opacity", "1"); play(e, { opacity: [0.6, 1] }, { duration: 300 }); }
      props.onDone?.();
      if (val(props.loop)) stopLoop = later(() => { if (id !== runs) return; void drawPath(els, { from: 1, to: 0, duration: dur * 0.6, stagger: gap / 2, easing: "in" }).finished.then(() => { if (id === runs) stopLoop = later(run, 300); }); }, 900);
    }, () => undefined);
  };
  onCleanup(() => { runs++; clearTimeout(stopLoop); });
  // hidden until it draws (each stroke at 0), so nothing flashes drawn first
  queueMicrotask(() => { const els = shapes(); if (els.length && !still(props.motion)) drawPath(els, { from: 0, to: 0, duration: 0 }); });
  const trigger = props.trigger ?? "visible";
  if (trigger === "mount") queueMicrotask(run);
  else if (trigger === "visible") { let done = false; whenVisible(box, (v) => { if (v && !done) { done = true; run(); } }); }
  let seen = false;
  effect(() => { val(props.play); if (!seen) { seen = true; if (trigger === "manual" && val(props.play)) untrack(() => queueMicrotask(run)); return; } untrack(run); });
  return box;
}
