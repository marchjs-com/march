// DeviceCompass (march/device): the Compass dial driven by where the device points. source="device" reads the compass
// heading from the motion sensors (iOS's own heading, else the absolute orientation), with a readable fallback where
// the page or the browser does not allow them; source="demo" is a stand-in you turn by dragging around the dial or with
// the arrow keys. With a `bearing` it guides you: "Turn 40° right", then "On course" (with a short buzz).
//
// READ prop source, heading, bearing, tolerance, mode, points, size, color, readout, labels, motion, onHeading
// DERIVE heading (from the source), turn (shortest way to the bearing), onCourse
// ON press + DRAG (demo: the angle of the pointer around the centre), key Arrows|Home|PageUp|PageDown (demo)
// TIMER frame (demo: a slow drift until it is touched; still under reduced motion)
// COMPOSE Compass (the dial), Button (sensor panel)
// EMIT onHeading
// TRANSLATE every text
import "./device-compass.css";
import { signal, computed, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import type { ColorToken } from "../../../theme/colors.ts";
import { pointerDrag } from "../../../behaviors/drag/index.ts";
import { haptic as buzz } from "../../../behaviors/haptic/index.ts";
import { still } from "../../../motion/engine/parts.ts";
import { onFrame } from "../../../motion/engine/clock.ts";
import { Compass } from "../../data/compass/index.ts";
import { Button } from "../../actions/button/index.ts";
import { motionSource, type SensorLabels } from "../sensor.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** Own texts. @tr Kendi metinler. */
export interface DeviceCompassLabels extends SensorLabels {
  /** "Turn 40° right" / "Turn 40° left". */
  turn?: ((degrees: number, side: "left" | "right") => string) | undefined;
  onCourse?: string | undefined;
  hint?: string | undefined;
}

export interface DeviceCompassProps {
  /** "device": the motion sensors (with a fallback); "demo": a stand-in turned by dragging or the arrow keys; none: `heading`. @tr "device": hareket algılayıcıları (yedekli); "demo": sürükleyerek ya da ok tuşlarıyla döndürülen temsilci; hiçbiri: `heading`. */
  source?: "device" | "demo" | undefined;
  /** Degrees from north, clockwise (without a source). @tr Kuzeyden saat yönünde derece (kaynak yokken). */
  heading?: MaybeFn<number | undefined>;
  /** A target bearing: the dial marks it and a line says which way to turn. @tr Bir hedef yön: kadran işaretler, bir satır hangi yana dönüleceğini söyler. */
  bearing?: MaybeFn<number | null | undefined>;
  /** Degrees within which you are on course (default 5). @tr Rotada sayıldığı derece (varsayılan 5). */
  tolerance?: MaybeFn<number | undefined>;
  /** Compass mode: "rose" (default: the rose turns) or "needle". @tr Pusula kipi: "rose" (varsayılan: gül döner) ya da "needle". */
  mode?: MaybeFn<"rose" | "needle" | undefined>;
  /** 4 or 8 points (default 8). @tr 4 ya da 8 yön (varsayılan 8). */
  points?: MaybeFn<4 | 8 | undefined>;
  /** Dial size in px (default 220). @tr Kadran boyutu, px (varsayılan 220). */
  size?: MaybeFn<number | undefined>;
  /** Colour token. @tr Renk belirteci. */
  color?: ColorToken | undefined;
  /** The rolling "045° NE" readout (default true). @tr Dönen "045° KD" göstergesi (varsayılan true). */
  readout?: boolean | undefined;
  /** A short buzz when you come on course (default true). @tr Rotaya gelince kısa bir titreşim (varsayılan true). */
  haptic?: boolean | undefined;
  /** Called with the heading as it changes. @tr Yön değiştikçe yönle çağrılır. */
  onHeading?: Handler<[heading: number]> | undefined;
  /** Own texts. @tr Kendi metinler. */
  labels?: DeviceCompassLabels | undefined;
  /** false / "none": no spring and no drift (reduced motion does the same). @tr false / "none": yay ve kayma yok (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

const norm = (d: number): number => ((d % 360) + 360) % 360;
/** The shortest turn from a heading to a bearing, in degrees (−180 … 180; + is to the right). @tr Bir yönden bir hedefe en kısa dönüş, derece (−180 … 180; + sağa). */
export const turnTo = (heading: number, bearing: number): number => { const d = norm(bearing - heading); return d > 180 ? d - 360 : d; };

/** `<DeviceCompass source="device" bearing={qibla} />`, `<DeviceCompass source="demo" />` */
export function DeviceCompass(props: DeviceCompassProps): Element {
  const L = (): DeviceCompassLabels => props.labels ?? {};
  const src = motionSource(() => props.source);
  const touched = signal(false);
  const heading = computed(() => { const k = src.kind(); return norm(k === "device" ? src.tilt!.heading() : k === "demo" ? src.demo.heading() : val(props.heading) ?? 0); });
  const turn = computed(() => { const b = val(props.bearing); return b == null ? null : turnTo(heading(), b); });
  const onCourse = computed(() => { const x = turn(); return x != null && Math.abs(x) <= (val(props.tolerance) ?? 5); });
  effect(() => { const hd = heading(); untrack(() => props.onHeading?.(hd)); });
  let was = false;
  effect(() => { const on = onCourse(); if (on && !was && props.haptic !== false) buzz("success"); was = on; });

  const demo = (): boolean => src.kind() === "demo";
  let dial!: HTMLElement;
  const fromPointer = (x: number, y: number): void => {
    const r = dial.getBoundingClientRect();
    const a = Math.atan2(x - (r.left + r.width / 2), -(y - (r.top + r.height / 2))) * 180 / Math.PI;
    // the rose turns under the lubber line: dragging it clockwise turns the heading the other way
    src.demo.heading.set(norm(val(props.mode) === "needle" ? a : -a));
  };
  effect(() => {
    if (!demo() || touched() || still(props.motion)) return;
    onCleanup(onFrame((_t, dt) => src.demo.heading.set(norm(src.demo.heading.peek() + dt * 0.012))));
  });
  const onKeyDown = (e: KeyboardEvent): void => {
    if (!demo()) return;
    const k = e.key, hd = src.demo.heading;
    const step = k === "PageUp" || k === "PageDown" ? 45 : e.shiftKey ? 10 : 2;
    if (k === "ArrowRight" || k === "ArrowUp" || k === "PageUp") hd.set(norm(hd.peek() + step));
    else if (k === "ArrowLeft" || k === "ArrowDown" || k === "PageDown") hd.set(norm(hd.peek() - step));
    else if (k === "Home") hd.set(0);
    else return;
    e.preventDefault();
    touched.set(true);
  };

  dial = h("div", {
    class: "m-dcompass-dial", tabindex: () => (demo() ? "0" : null),
    "aria-description": () => (demo() ? L().hint ?? t`Demo: drag around the dial or use the arrow keys to turn; Home faces north.` : null),
    onPointerDown: (e: PointerEvent) => { if (!demo()) return; touched.set(true); fromPointer(e.clientX, e.clientY); pointerDrag(e, { threshold: 0, onMove: (p) => fromPointer(p.clientX, p.clientY) }); },
    onKeyDown,
  }, h(Compass, {
    heading, get bearing() { return val(props.bearing) ?? null; }, get mode() { return val(props.mode); }, get points() { return val(props.points) ?? 8; },
    get size() { return val(props.size) ?? 220; }, color: props.color, readout: props.readout !== false, get motion() { return val(props.motion); },
  })) as HTMLElement;

  // one line that changes its words (a polite status: rounded degrees, so it does not chatter)
  const guide = h("p", { class: () => cx("m-dcompass-guide", onCourse() && "is-on"), role: "status", hidden: () => turn() == null }, () => {
    const x = turn();
    if (x == null) return "";
    const deg = Math.round(Math.abs(x) / 5) * 5, side = x > 0 ? "right" : "left";
    return onCourse() ? L().onCourse ?? t`On course` : L().turn?.(deg, side) ?? (side === "right" ? t`Turn ${deg}° right` : t`Turn ${deg}° left`);
  });
  return h("div", { class: () => cx("m-dcompass", demo() && "is-demo", val(props.class)) },
    dial, guide,
    () => (demo() ? h("p", { class: "m-dcompass-hint" }, L().hint ?? t`Demo: drag around the dial or use the arrow keys to turn; Home faces north.`) : null),
    src.panel((p, ...c) => h(Button, p, ...c), L())) as Element;
}
