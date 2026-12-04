// The illustrations of ErrorPage, one per kind, drawn for March (no outside artwork). Each is a list of shapes in a
// 240 × 160 box; colours come from classes (theme tokens, light / dark, the accent). Parts that move carry
// `data-m-move` (a name in MOVES) and an optional `data-m-delay` (ms): ErrorPage plays them on the motion engine, and
// your own illustration can opt in with the same attributes.
import { h } from "../../../dom/h.ts";

type Shape = [tag: string, attrs: Record<string, string | number>, kids?: Shape[]];

/** The loops a part can play: keyframes, ms, easing, alternate or not. */
export const MOVES: Record<string, [Keyframe[], number, string, boolean]> = {
  drift: [[{ transform: "translateY(0px)" }, { transform: "translateY(-8px)" }], 2800, "in-out", true],
  shadow: [[{ transform: "scale(1)", opacity: 1 }, { transform: "scale(.78)", opacity: 0.55 }], 2800, "in-out", true],
  bob: [[{ transform: "translateY(0px)" }, { transform: "translateY(-5px)" }], 1300, "in-out", true],
  blink: [[{ opacity: 1 }, { opacity: 0.2 }], 1600, "in-out", true],
  spin: [[{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }], 9000, "linear", false],
  "spin-back": [[{ transform: "rotate(0deg)" }, { transform: "rotate(-360deg)" }], 6000, "linear", false],
  float: [[{ transform: "translateX(0px)" }, { transform: "translateX(16px)" }], 5200, "in-out", true],
  puff: [[{ transform: "translateY(0px) scale(.6)", opacity: 0.8 }, { transform: "translateY(-18px) scale(1.25)", opacity: 0 }], 2400, "out", false],
  slide: [[{ transform: "translateX(0px)" }, { transform: "translateX(-20px)" }], 1400, "linear", false],
  "apart-start": [[{ transform: "translateX(0px)" }, { transform: "translateX(-7px)" }], 1500, "in-out", true],
  "apart-end": [[{ transform: "translateX(0px)" }, { transform: "translateX(7px)" }], 1500, "in-out", true],
};

const L = "m-ep-line", S = "m-ep-soft", A = "m-ep-accent", AS = "m-ep-accent-soft", SF = "m-ep-surface";
const shadow = (cx: number, rx: number, move?: string): Shape => ["ellipse", { class: "m-ep-shadow", cx, cy: 146, rx, ry: 7, ...(move ? { "data-m-move": move } : {}) }];
const star = (x: number, y: number, r: number, delay: number): Shape => ["path", { class: "m-ep-star", "data-m-move": "blink", "data-m-delay": delay,
  d: `M${x} ${y - r}q${r * 0.15} ${r * 0.85} ${r} ${r}q${-r * 0.85} ${r * 0.15} ${-r} ${r}q${-r * 0.15} ${-r * 0.85} ${-r} ${-r}q${r * 0.85} ${-r * 0.15} ${r} ${-r}z` }];
const gear = (cx: number, cy: number, r: number, move: string): Shape => {
  const dash = (2 * Math.PI * r) / 20;
  return ["g", { "data-m-move": move }, [
    ["circle", { class: "m-ep-teeth", cx, cy, r, "stroke-width": r * 0.5, "stroke-dasharray": `${dash.toFixed(2)} ${dash.toFixed(2)}` }],
    ["circle", { class: `${S} ${L}`, cx, cy, r: r * 0.78 }],
    ["circle", { class: `${SF} ${L}`, cx, cy, r: r * 0.3 }],
  ]];
};
const cloud = (x: number, y: number, k: number, cls: string): Shape => ["path", { class: cls,
  d: `M${x} ${y}h${46 * k}a${12 * k} ${12 * k} 0 0 0 0-${24 * k}a${16 * k} ${16 * k} 0 0 0-${30 * k}-${8 * k}a${12 * k} ${12 * k} 0 0 0-${22 * k} ${8 * k}a${12 * k} ${12 * k} 0 0 0 ${6 * k} ${24 * k}z` }];

let clips = 0;
const ART: Record<string, () => Shape[]> = {
  // lost: a pin with a question floats over a path that runs out
  "404": () => [
    shadow(120, 22, "shadow"),
    ["g", { "data-m-move": "float" }, [cloud(28, 52, 0.9, `${S} ${L}`)]],
    ["path", { class: `${L} m-ep-dash`, d: "M26 146c26-20 40-38 70-30s52 26 80 6" }],
    ["circle", { class: A, cx: 178, cy: 121, r: 4.5 }],
    ["g", { "data-m-move": "drift" }, [
      ["path", { class: A, d: "M120 26c-18 0-32 14-32 31 0 24 32 52 32 52s32-28 32-52c0-17-14-31-32-31z" }],
      ["circle", { class: SF, cx: 120, cy: 57, r: 14 }],
      ["path", { class: `${L} m-ep-ink`, d: "M114.5 53a5.5 5.5 0 1 1 7.8 5c-1.6.8-2.3 1.8-2.3 3.4" }],
      ["circle", { class: "m-ep-dot", cx: 120, cy: 66.5, r: 1.8 }],
    ]],
    star(196, 34, 6, 0), star(212, 76, 4, 500), star(54, 96, 4, 900),
  ],
  // broken: a little machine with crossed eyes, its gear still turning, smoke rising
  "500": () => [
    shadow(120, 64),
    ["rect", { class: `${S} ${L}`, x: 66, y: 50, width: 100, height: 90, rx: 14 }],
    ["rect", { class: AS, x: 80, y: 64, width: 72, height: 42, rx: 8 }],
    ["path", { class: L, d: "M97 77l8 8m0-8l-8 8M127 77l8 8m0-8l-8 8M104 98q6-5 12 0t12 0" }],
    ["path", { class: L, d: "M82 120h30M82 128h20" }],
    ["circle", { class: "m-ep-alarm", cx: 148, cy: 124, r: 4.5, "data-m-move": "blink" }],
    gear(176, 50, 15, "spin"),
    ["circle", { class: "m-ep-smoke", cx: 186, cy: 26, r: 6, "data-m-move": "puff" }],
    ["circle", { class: "m-ep-smoke", cx: 192, cy: 22, r: 5, "data-m-move": "puff", "data-m-delay": 800 }],
    ["circle", { class: "m-ep-smoke", cx: 182, cy: 20, r: 4, "data-m-move": "puff", "data-m-delay": 1600 }],
  ],
  // maintenance: two gears turn above a striped barrier, a cone beside it
  maintenance: () => {
    const id = `m-ep-clip-${++clips}`;
    const stripes: Shape[] = [];
    for (let x = 30; x < 230; x += 20) stripes.push(["path", { class: A, d: `M${x} 108l12-22h10l-12 22z` }]);
    return [
      shadow(120, 84),
      gear(104, 44, 20, "spin"), gear(140, 30, 11, "spin-back"),
      ["defs", {}, [["clipPath", { id }, [["rect", { x: 44, y: 86, width: 152, height: 22, rx: 5 }]]]]],
      ["rect", { class: SF, x: 44, y: 86, width: 152, height: 22, rx: 5 }],
      ["g", { "clip-path": `url(#${id})` }, [["g", { "data-m-move": "slide" }, stripes]]],
      ["rect", { class: L, x: 44, y: 86, width: 152, height: 22, rx: 5, fill: "none" }],
      ["path", { class: L, d: "M66 108v38M174 108v38M58 146h16M166 146h16" }],
      ["circle", { class: "m-ep-alarm m-ep-warn", cx: 66, cy: 80, r: 4.5, "data-m-move": "blink" }],
      ["circle", { class: "m-ep-alarm m-ep-warn", cx: 174, cy: 80, r: 4.5, "data-m-move": "blink", "data-m-delay": 800 }],
      ["path", { class: A, d: "M204 146l9-40h8l9 40z" }],
      ["path", { class: SF, d: "M208.4 126.5h17.2l1.4 6.5h-20z" }],
    ];
  },
  // offline: under a cloud, the plug and the socket drift apart, a spark between them
  offline: () => [
    shadow(120, 76),
    ["g", { "data-m-move": "float" }, [cloud(86, 50, 1.25, `${S} ${L}`)]],
    star(48, 36, 5, 300),
    ["g", { "data-m-move": "apart-start" }, [
      ["path", { class: L, d: "M20 120h66" }],
      ["rect", { class: A, x: 84, y: 109, width: 24, height: 22, rx: 5 }],
      ["path", { class: L, d: "M108 114h9M108 126h9" }],
    ]],
    ["g", { "data-m-move": "apart-end" }, [
      ["rect", { class: `${S} ${L}`, x: 130, y: 107, width: 24, height: 26, rx: 5 }],
      ["path", { class: L, d: "M154 120h66" }],
    ]],
    ["path", { class: "m-ep-spark", d: "M121 98l-4 8h6l-4 8", "data-m-move": "blink" }],
  ],
  // forbidden: a lock on a shield, its shackle lifting a little, stars around
  forbidden: () => [
    shadow(120, 48),
    ["path", { class: `${S} ${L}`, d: "M120 20l46 16v34c0 32-20 54-46 66-26-12-46-34-46-66V36z" }],
    ["g", { "data-m-move": "bob" }, [["path", { class: `${L} m-ep-thick`, d: "M107 76V64a13 13 0 0 1 26 0v12" }]]],
    ["rect", { class: A, x: 98, y: 74, width: 44, height: 34, rx: 7 }],
    ["circle", { class: SF, cx: 120, cy: 88, r: 5 }],
    ["path", { class: SF, d: "M118 90h4l1.4 10h-6.8z" }],
    star(186, 34, 6, 0), star(52, 46, 5, 700), star(196, 98, 4, 1200),
  ],
};

const draw = ([tag, attrs, kids]: Shape): Element => h(tag, attrs, kids?.map(draw)) as Element;

/** The illustration of a kind: an aria-hidden SVG (the page's title and text say what happened). */
export function errorArt(kind: string): SVGSVGElement {
  return h("svg", { class: `m-errpage-art m-errpage-art-${kind}`, viewBox: "0 0 240 160", "aria-hidden": "true", focusable: "false" },
    (ART[kind] ?? ART["404"]!)().map(draw)) as SVGSVGElement;
}
