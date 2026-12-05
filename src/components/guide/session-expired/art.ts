// The small illustrations of SessionExpired, one per reason, drawn for March (no outside artwork): an hourglass that
// ran out (expired), a laptop handing over to a phone (signed in elsewhere), an access card with a stop stamp
// (revoked). Shapes in a 160 × 110 box; colours come from classes (theme tokens, light / dark, the accent). Parts that
// move carry `data-m-move` (a name in SESSION_MOVES) and an optional `data-m-delay` (ms): SessionExpired plays them on
// the motion engine; your own illustration can opt in with the same attributes.
import { h } from "../../../dom/h.ts";
import { MOVES } from "../../app/error-page/art.ts";

type Shape = [tag: string, attrs: Record<string, string | number>, kids?: Shape[]];

/** The loops a part can play: ErrorPage's (drift, bob, blink, float…) and the falling sand. */
export const SESSION_MOVES: Record<string, [Keyframe[], number, string, boolean]> = {
  ...MOVES,
  fall: [[{ transform: "translateY(-6px)", opacity: 0 }, { transform: "translateY(0px)", opacity: 1, offset: 0.3 }, { transform: "translateY(16px)", opacity: 0 }], 1400, "in", false],
};

const L = "m-sesx-line", S = "m-sesx-soft", A = "m-sesx-accent", AS = "m-sesx-accent-soft", SF = "m-sesx-surface";
const shadow = (cx: number, rx: number): Shape => ["ellipse", { class: "m-sesx-shadow", cx, cy: 101, rx, ry: 5 }];
const star = (x: number, y: number, r: number, delay: number): Shape => ["path", { class: "m-sesx-star", "data-m-move": "blink", "data-m-delay": delay,
  d: `M${x} ${y - r}q${r * 0.15} ${r * 0.85} ${r} ${r}q${-r * 0.85} ${r * 0.15} ${-r} ${r}q${-r * 0.15} ${-r * 0.85} ${-r} ${-r}q${r * 0.85} ${-r * 0.15} ${r} ${-r}z` }];

const ART: Record<string, () => Shape[]> = {
  // expired: the hourglass ran out, the last grains still falling
  expired: () => [
    shadow(80, 34),
    ["path", { class: `${S} ${L}`, d: "M57 20h46c0 22-17 26-17 35s17 13 17 35H57c0-22 17-26 17-35s-17-13-17-35z" }],
    ["path", { class: AS, d: "M74 44h12l-6 7z" }],
    ["path", { class: A, d: "M61 89c4-13 13-17 19-17s15 4 19 17z" }],
    ["circle", { class: A, cx: 80, cy: 60, r: 1.8, "data-m-move": "fall" }],
    ["circle", { class: A, cx: 80, cy: 60, r: 1.6, "data-m-move": "fall", "data-m-delay": 700 }],
    ["rect", { class: `${A} m-sesx-cap`, x: 48, y: 13, width: 64, height: 8, rx: 4 }],
    ["rect", { class: `${A} m-sesx-cap`, x: 48, y: 89, width: 64, height: 8, rx: 4 }],
    star(128, 26, 6, 0), star(32, 44, 4, 600), star(134, 70, 3.5, 1100),
  ],
  // elsewhere: the session moved from this laptop to a phone
  elsewhere: () => [
    shadow(78, 66),
    ["rect", { class: `${S} ${L}`, x: 18, y: 30, width: 66, height: 44, rx: 5 }],
    ["path", { class: L, d: "M30 46h26M30 56h18" }],
    ["path", { class: `${SF} ${L}`, d: "M10 80h82l-6 8H16z" }],
    ["path", { class: `${L} m-sesx-dash`, d: "M74 24c10-16 34-18 44-2" }],
    ["path", { class: L, d: "M112 16l7 6-9 3" }],
    ["g", { "data-m-move": "bob" }, [
      ["rect", { class: `${SF} ${L}`, x: 108, y: 34, width: 36, height: 58, rx: 7 }],
      ["rect", { class: AS, x: 114, y: 42, width: 24, height: 38, rx: 3 }],
      ["circle", { class: A, cx: 126, cy: 56, r: 6 }],
      ["path", { class: A, d: "M117 74c2-6 6-8 9-8s7 2 9 8z" }],
    ]],
    ["circle", { class: "m-sesx-ping", cx: 141, cy: 36, r: 4, "data-m-move": "blink" }],
  ],
  // revoked: an access card under a stop stamp
  revoked: () => [
    shadow(80, 44),
    ["rect", { class: `${S} ${L}`, x: 30, y: 22, width: 92, height: 62, rx: 8 }],
    ["circle", { class: AS, cx: 54, cy: 48, r: 11 }],
    ["circle", { class: A, cx: 54, cy: 45, r: 4.5 }],
    ["path", { class: A, d: "M46 57c2-5 5-6 8-6s6 1 8 6z" }],
    ["path", { class: L, d: "M74 42h32M74 52h22M42 72h52" }],
    ["g", { "data-m-move": "bob" }, [
      ["circle", { class: `${SF} m-sesx-stop`, cx: 118, cy: 76, r: 17 }],
      ["path", { class: "m-sesx-stop", d: "M106 88l24-24" }],
    ]],
    star(30, 18, 5, 300), star(140, 30, 4, 900),
  ],
};

const draw = ([tag, attrs, kids]: Shape): Element => h(tag, attrs, kids?.map(draw)) as Element;

/** The illustration of a reason: an aria-hidden SVG (the title and text say what happened). */
export function sessionArt(reason: string): SVGSVGElement {
  return h("svg", { class: `m-sesx-art m-sesx-art-${reason}`, viewBox: "0 0 160 110", "aria-hidden": "true", focusable: "false" },
    (ART[reason] ?? ART.expired!)().map(draw)) as SVGSVGElement;
}
