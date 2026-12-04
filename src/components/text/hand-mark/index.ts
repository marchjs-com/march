// HandMark (march/text): a hand-drawn mark on a piece of text, drawn with a pen when it comes into view: underline,
// wavy underline, circle, box, marker highlight, strike-through, cross-out or brackets. The strokes are SVG paths with
// a little wobble (seeded, so a mark keeps its shape), drawn on the motion engine (drawPath) and redrawn when the text
// reflows (wrapped lines get their own underline). The text stays plain text; the drawing is decoration.
import "./hand-mark.css";
import { signal, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { val, clamp, cx, on, setStyle, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { observeSize, whenVisible } from "../../../ui/observe.ts";
import { still } from "../../../motion/engine/parts.ts";
import { drawPath } from "../../../motion/svg.ts";
import type { Playback } from "../../../motion/engine/playback.ts";
import { colorAttr, type ColorToken } from "../../../theme/colors.ts";

/** The mark's shape. */
export type HandMarkKind = "underline" | "wavy" | "circle" | "box" | "marker" | "strike" | "cross" | "bracket";
/** What draws it: first time in view (default), at mount, on hover, or only `show`. */
export type HandMarkTrigger = "visible" | "mount" | "hover" | "manual";
/** A box in the mark's own pixels. */
export interface HandMarkRect { x: number; y: number; w: number; h: number }

/** Replaceable drawing: gets the strokes and whether to draw (true) or erase (false); returns a playback or nothing. */
export type HandMarkDraw = (paths: SVGPathElement[], o: { on: boolean; duration: number; delay: number }) => Playback | void;

export interface HandMarkProps {
  /** underline (default), wavy, circle, box, marker, strike, cross, bracket. @tr underline (varsayılan), wavy, circle, box, marker, strike, cross, bracket. */
  kind?: MaybeFn<HandMarkKind | undefined>;
  /** Theme colour token of the pen (default: warning for marker, else the accent). @tr Kalemin tema renk belirteci (varsayılan: marker için warning, diğerleri vurgu rengi). */
  color?: MaybeFn<ColorToken | undefined>;
  /** Stroke width in px (default 2.5; a marker is as tall as the line). @tr Çizgi kalınlığı px (varsayılan 2.5; marker satır kadar kalın). */
  strokeWidth?: MaybeFn<number | undefined>;
  /** How shaky the hand is, 0 (ruler) to 1. Default 0.5. @tr Elin ne kadar titrek olduğu, 0 (cetvel) ile 1 arası. Varsayılan 0.5. */
  roughness?: MaybeFn<number | undefined>;
  /** Strokes drawn on top of each other (1–3; default 2 for circle and box, else 1). @tr Üst üste çizilen geçiş sayısı (1–3; daire ve kutuda varsayılan 2, diğerlerinde 1). */
  passes?: MaybeFn<number | undefined>;
  /** Space between the text and the mark, px (default 4). @tr Metinle işaret arasındaki boşluk, px (varsayılan 4). */
  padding?: MaybeFn<number | undefined>;
  /** What draws it: "visible" (default), "mount", "hover" or "manual" (only `show`). @tr Neyin çizdiği: "visible" (varsayılan), "mount", "hover" ya da "manual" (yalnız `show`). */
  trigger?: HandMarkTrigger | undefined;
  /** Manual: true draws, false erases. @tr Elle: true çizer, false siler. */
  show?: MaybeFn<boolean | undefined>;
  /** Drawing time in ms (default 800). @tr Çizim süresi ms (varsayılan 800). */
  duration?: MaybeFn<number | undefined>;
  /** Wait before drawing, ms (a sequence of marks). @tr Çizmeden önce bekleme, ms (sıralı işaretler). */
  delay?: MaybeFn<number | undefined>;
  /** Seed of the wobble (default: from the text): the same seed, the same mark. @tr Titremenin tohumu (varsayılan: metinden): aynı tohum, aynı işaret. */
  seed?: number | undefined;
  /** Own drawing animation, or false to show the mark at once. @tr Kendi çizim animasyonun ya da işareti hemen göstermek için false. */
  draw?: HandMarkDraw | false | undefined;
  /** false (or reduced motion): the mark is there at once. @tr false (ya da azaltılmış hareket): işaret hemen görünür. */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Said after the text to screen readers (e.g. "important"); the drawing itself is decoration. @tr Ekran okuyuculara metinden sonra söylenir (ör. "önemli"); çizim süstür. */
  label?: MaybeFn<string | undefined>;
  /** Called when the mark has been drawn. @tr İşaret çizilince çağrılır. */
  onDrawn?: Handler<[]> | undefined;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
  /** The marked text. @tr İşaretlenen metin. */
  children?: unknown;
}

/** A small seeded random generator (mulberry32): the same seed gives the same wobble. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hash = (s: string): number => { let x = 0x811c9dc5; for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 0x01000193); return x >>> 0; };
const f = (n: number): string => n.toFixed(1);

/**
 * The strokes of a mark (path data, one per stroke) around the line boxes of the text, in the mark's own pixels.
 * Pure: the same rects, kind, roughness and seed give the same strokes.
 */
export function handMarkPaths(kind: HandMarkKind, rects: readonly HandMarkRect[], o: { roughness?: number | undefined; passes?: number | undefined; padding?: number | undefined; seed?: number | undefined } = {}): string[] {
  if (!rects.length) return [];
  const rnd = seeded(o.seed ?? 1), r = clamp(o.roughness ?? 0.5, 0, 1), pad = o.padding ?? 4;
  const j = (amt: number): number => (rnd() * 2 - 1) * amt * r;
  const passes = clamp(Math.round(o.passes ?? (kind === "circle" || kind === "box" ? 2 : 1)), 1, 3);
  const line = (x1: number, y1: number, x2: number, y2: number, amt = 2.5): string => {
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    return `M${f(x1 + j(amt))} ${f(y1 + j(amt))} Q${f(mx + j(amt * 2))} ${f(my + j(amt * 1.5))} ${f(x2 + j(amt))} ${f(y2 + j(amt))}`;
  };
  const out: string[] = [];
  const box = rects.reduce((b, q) => ({ x: Math.min(b.x, q.x), y: Math.min(b.y, q.y), r: Math.max(b.r, q.x + q.w), b: Math.max(b.b, q.y + q.h) }),
    { x: Infinity, y: Infinity, r: -Infinity, b: -Infinity });
  for (let p = 0; p < passes; p++) {
    if (kind === "underline" || kind === "strike" || kind === "marker") {
      for (const q of rects) {
        const y = kind === "underline" ? q.y + q.h + 1.5 : kind === "strike" ? q.y + q.h * 0.55 : q.y + q.h * 0.55;
        out.push(line(q.x - (kind === "marker" ? 2 : pad / 2), y, q.x + q.w + (kind === "marker" ? 2 : pad / 2), y + j(2), kind === "marker" ? 1.2 : 2.5));
      }
    } else if (kind === "wavy") {
      for (const q of rects) {
        const y = q.y + q.h + 3, step = 7, n = Math.max(2, Math.round(q.w / step));
        let d = `M${f(q.x)} ${f(y)}`;
        for (let i = 1; i <= n; i++) d += ` Q${f(q.x + (i - 0.5) * (q.w / n))} ${f(y + (i % 2 ? -3.5 : 3.5) + j(1))} ${f(q.x + i * (q.w / n))} ${f(y + j(0.6))}`;
        out.push(d);
      }
    } else if (kind === "circle") {
      const cx = (box.x + box.r) / 2, cy = (box.y + box.b) / 2, rx = (box.r - box.x) / 2 + pad * 2.2, ry = (box.b - box.y) / 2 + pad * 1.6;
      const start = -Math.PI * (0.62 + j(0.08)), turn = Math.PI * 2 * (1.08 + rnd() * 0.06), n = 14;
      const pt = (i: number): [number, number] => {
        const a = start + (turn * i) / n, k = 1 + j(0.06) + (i === 0 ? -0.04 : 0);
        return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k];
      };
      const pts = Array.from({ length: n + 1 }, (_, i) => pt(i));
      let d = `M${f(pts[0]![0])} ${f(pts[0]![1])}`;
      // a smooth curve through the points (Catmull-Rom as cubic Béziers)
      for (let i = 0; i < n; i++) {
        const p0 = pts[Math.max(0, i - 1)]!, p1 = pts[i]!, p2 = pts[i + 1]!, p3 = pts[Math.min(n, i + 2)]!;
        d += ` C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
      }
      out.push(d);
    } else if (kind === "box") {
      const x1 = box.x - pad * 1.6, y1 = box.y - pad, x2 = box.r + pad * 1.6, y2 = box.b + pad, o2 = 4;
      out.push([line(x1 - o2, y1, x2 + o2, y1), line(x2, y1 - o2, x2, y2 + o2), line(x2 + o2, y2, x1 - o2, y2), line(x1, y2 + o2, x1, y1 - o2)].join(" "));
    } else if (kind === "cross") {
      out.push(line(box.x - pad, box.y, box.r + pad, box.b, 3), line(box.x - pad, box.b, box.r + pad, box.y, 3));
    } else if (kind === "bracket") {
      const t = box.y - pad, b = box.b + pad, l = box.x - pad * 1.5, rr = box.r + pad * 1.5, arm = Math.min(10, (b - t) / 3);
      out.push(`${line(l + arm, t, l, t, 1)} ${line(l, t, l, b, 1.5)} ${line(l, b, l + arm, b, 1)}`, `${line(rr - arm, t, rr, t, 1)} ${line(rr, t, rr, b, 1.5)} ${line(rr, b, rr - arm, b, 1)}`);
    }
  }
  return out;
}

const pen: HandMarkDraw = (paths, o) => drawPath(paths, o.on
  ? { duration: o.duration, delay: o.delay, easing: "in-out", stagger: paths.length > 1 ? Math.min(220, o.duration / paths.length) : 0 }
  : { from: 1, to: 0, duration: Math.min(400, o.duration), easing: "in" });

/** `<HandMark kind="circle">önemli</HandMark>` — a hand-drawn mark that draws itself on the text. */
export function HandMark(props: HandMarkProps): Element {
  const trigger = props.trigger ?? "visible";
  const kind = (): HandMarkKind => val(props.kind) ?? "underline";
  const shown = signal(trigger === "mount");
  const strokes = signal<string[]>([]);
  let textEl!: HTMLElement, svg!: SVGSVGElement, run: Playback | void, drawn = false;

  // the line boxes of the text, in the svg's own pixels (one per wrapped line)
  const measure = (): void => {
    if (!textEl || !svg) return;
    const base = svg.getBoundingClientRect?.() ?? { left: 0, top: 0 };
    const list = Array.from(textEl.getClientRects?.() ?? []).filter((q) => q.width > 0);
    const rects: HandMarkRect[] = list.length
      ? list.map((q) => ({ x: q.left - base.left, y: q.top - base.top, w: q.width, h: q.height }))
      : [{ x: 0, y: 0, w: Math.max(24, (textEl.textContent ?? "").length * 8), h: 20 }];
    untrack(() => strokes.set(handMarkPaths(kind(), rects, {
      roughness: val(props.roughness), passes: val(props.passes), padding: val(props.padding), seed: props.seed ?? hash(textEl.textContent ?? ""),
    })));
  };

  const paths = (): SVGPathElement[] => Array.from(svg?.querySelectorAll<SVGPathElement>("path") ?? []);
  const hide = (list: SVGPathElement[]): void => { for (const p of list) { p.setAttribute("pathLength", "1"); p.style.setProperty("stroke-dasharray", "1 1"); p.style.setProperty("stroke-dashoffset", "1"); } };
  const reveal = (list: SVGPathElement[]): void => { for (const p of list) { p.style.removeProperty("stroke-dasharray"); p.style.removeProperty("stroke-dashoffset"); } };
  const done = (): void => { if (!drawn && untrack(shown)) { drawn = true; props.onDrawn?.(); } };
  // draw (on) or erase (off) with the pen; without motion the mark simply appears or goes
  const animateTo = (on: boolean): void => {
    run?.cancel();
    const list = paths(), d = props.draw;
    if (d === false || untrack(() => still(props.motion))) { if (on) { reveal(list); done(); } else hide(list); return; }
    run = (d ?? pen)(list, { on, duration: untrack(() => val(props.duration)) ?? 800, delay: on ? untrack(() => val(props.delay)) ?? 0 : 0 });
    if (on) void (run?.finished ?? Promise.resolve()).then(done);
  };
  onCleanup(() => run?.cancel());

  const color = (): string | null => colorAttr(val(props.color) ?? (kind() === "marker" ? "warning" : undefined));
  const root = h("span", {
    class: () => cx("m-hmark", `m-hmark-${kind()}`, shown() && "is-drawn", val(props.class)),
    "data-m-color": color,
    ref: (x: HTMLElement) => {
      if (trigger === "visible") whenVisible(x, (v) => { if (v) shown.set(true); });
      if (trigger === "hover") { on(x, "pointerenter", () => shown.set(true)); on(x, "pointerleave", () => shown.set(false)); on(x, "focusin", () => shown.set(true)); on(x, "focusout", () => shown.set(false)); }
      observeSize(x, measure);
    },
  },
  h("span", { class: "m-hmark-text", ref: (x: HTMLElement) => { textEl = x; } }, props.children),
  h("svg", { class: "m-hmark-svg", "aria-hidden": "true", focusable: "false", ref: (x: SVGSVGElement) => { svg = x; } },
    () => strokes().map((d) => h("path", { d, class: "m-hmark-stroke" }))),
  () => { const l = val(props.label); return l ? h("span", { class: "m-sr-only" }, ` (${l})`) : null; }) as HTMLElement;

  // the pen width as a custom property (CSSOM)
  effect(() => { const wd = val(props.strokeWidth); setStyle(root, { "--m-hmark-w": wd != null ? `${wd}px` : null }); });
  // the kind and the wobble settings: new strokes
  effect(() => { kind(); val(props.roughness); val(props.passes); val(props.padding); untrack(measure); });
  // manual
  if (trigger === "manual") effect(() => { const s = !!val(props.show); untrack(() => shown.set(s)); });
  // draw / erase when it turns on / off; new strokes after a reflow (or a new kind) are shown or hidden as they are
  let wasOn = false;
  effect(() => {
    const on = shown();
    strokes();
    untrack(() => queueMicrotask(() => {
      if (on !== wasOn) { wasOn = on; animateTo(on); } else if (on) { run?.cancel(); reveal(paths()); } else hide(paths());
    }));
  });
  return root;
}
