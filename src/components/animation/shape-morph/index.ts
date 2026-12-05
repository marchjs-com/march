// ShapeMorph (march/animation): a picture, an avatar or a colour field whose outline flows from one shape into the
// next: circle, square, triangle, diamond, hexagon, star, blob, flower. Every shape is sampled at the same angles, so
// the clip-path morphs cleanly on the motion engine (shapeMorph), and an interrupted morph goes on from the outline on
// screen. It can cycle through a list while on screen, follow a `shape` you set, or take a shape on hover.
//
// READ prop shape | shapes, interval, hover, size, color, children, label, motion, onShape
// STATE index (cycle), hovering
// DERIVE the shape now (hover › shape › shapes[index])
// TIMER delay (the cycle, only while on screen)
// OBSERVE visible
// ON hover-in / hover-out (hover)
// ANIMATE shapeMorph (motion engine); at once under reduced motion
// EMIT onShape
import "./shape-morph.css";
import { signal, computed, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { val, cx, later, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { colorAttr, type ColorToken } from "../../../theme/colors.ts";
import { whenVisible } from "../../../ui/observe.ts";
import { shapeMorph, shapePolygon, type ShapeName } from "../../../motion/morph.ts";
import { still } from "../../../motion/engine/parts.ts";

export { shapePolygon, type ShapeName };

/** Every shape name, in a pleasant order for cycling. @tr Tüm şekil adları, döngü için hoş bir sırayla. */
export const SHAPES: readonly ShapeName[] = ["circle", "blob", "flower", "star", "hexagon", "diamond", "triangle", "square"];

export interface ShapeMorphProps {
  /** The shape (controlled); a change morphs to it. @tr Şekil (denetimli); değişince ona dönüşür. */
  shape?: MaybeFn<ShapeName | undefined>;
  /** Shapes to cycle through while on screen (without `shape`). @tr Ekrandayken dönülen şekiller (`shape` yokken). */
  shapes?: MaybeFn<readonly ShapeName[] | undefined>;
  /** ms each shape stays in the cycle (default 2200). @tr Döngüde her şeklin kaldığı ms (varsayılan 2200). */
  interval?: MaybeFn<number | undefined>;
  /** The shape it takes while the pointer is over it. @tr İşaretçi üzerindeyken aldığı şekil. */
  hover?: MaybeFn<ShapeName | undefined>;
  /** Size: px or a CSS length (default 10rem; with children: their size). @tr Boyut: px ya da CSS uzunluğu (varsayılan 10rem; çocuklarla: onların boyutu). */
  size?: MaybeFn<number | string | undefined>;
  /** Fill colour token without children (default the accent). @tr Çocuk yokken dolgu renk belirteci (varsayılan vurgu rengi). */
  color?: ColorToken | undefined;
  /** ms of one morph (default 650). @tr Bir dönüşümün ms'si (varsayılan 650). */
  duration?: MaybeFn<number | undefined>;
  /** Easing of the morph (default "spring"). @tr Dönüşümün yumuşatması (varsayılan "spring"). */
  easing?: MaybeFn<string | undefined>;
  /** Accessible name (else decoration). @tr Erişilebilir ad (yoksa süs). */
  label?: MaybeFn<string | undefined>;
  /** Called with each new shape. @tr Her yeni şekille çağrılır. */
  onShape?: Handler<[shape: ShapeName]> | undefined;
  /** false / "none": the shape changes at once and the cycle stops (reduced motion does the same). @tr false / "none": şekil hemen değişir ve döngü durur (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** What is shaped: an image, an avatar, anything (default a colour field). @tr Şekil verilen: bir görsel, avatar, herhangi bir şey (varsayılan bir renk alanı). */
  children?: unknown;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

/** `<ShapeMorph shapes={["circle", "blob", "star"]}><Picture src={photo} alt="" /></ShapeMorph>` */
export function ShapeMorph(props: ShapeMorphProps): Element {
  const index = signal(0), hovering = signal(false), visible = signal(false);
  const list = (): readonly ShapeName[] => val(props.shapes) ?? SHAPES;
  const now = computed<ShapeName>(() => (hovering() && val(props.hover)) || val(props.shape) || list()[index() % Math.max(1, list().length)] || "circle");
  const size = (): string | null => { const s = val(props.size); return s == null ? (props.children == null ? "10rem" : null) : typeof s === "number" ? `${s}px` : s; };
  const el = h("div", {
    class: () => cx("m-shape", props.children == null && "is-fill", val(props.class)), "data-m-color": colorAttr(props.color),
    style: () => (size() ? { inlineSize: size(), blockSize: size() } : {}),
    role: () => (val(props.label) ? "img" : null), "aria-label": () => val(props.label) ?? null, "aria-hidden": () => (val(props.label) ? null : "true"),
    onPointerEnter: () => { if (val(props.hover)) hovering.set(true); }, onPointerLeave: () => hovering.set(false),
  }, props.children) as HTMLElement;
  // the first shape at once, then every change morphs
  el.style.setProperty("clip-path", shapePolygon(untrack(now)));
  el.setAttribute("data-m-shape", untrack(now));
  let first = true;
  effect(() => {
    const to = now();
    if (first) { first = false; return; }
    untrack(() => {
      props.onShape?.(to);
      if (still(props.motion)) { el.style.setProperty("clip-path", shapePolygon(to)); el.setAttribute("data-m-shape", to); return; }
      shapeMorph(el, to, { duration: val(props.duration) ?? 650, easing: val(props.easing) ?? "spring" });
    });
  });
  // the cycle runs only on screen, without a controlled shape, with motion on
  whenVisible(el, (v) => visible.set(v));
  effect(() => {
    if (!visible() || val(props.shape) || still(props.motion) || list().length < 2) return;
    const id = later(() => index.set(untrack(index) + 1), val(props.interval) ?? 2200);
    index();
    onCleanup(() => clearTimeout(id));
  });
  return el;
}
