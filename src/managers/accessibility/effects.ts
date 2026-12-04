// The heavier helpers of the accessibility manager, loaded the first time one of them is turned on:
//   - colour-vision filters: one SVG <filter> (a colour matrix) per type, referenced from accessibility.css on <html>.
//     "correct" shifts the colours a type cannot tell apart into ones it can (daltonize: I + E·(I − S)); "simulate"
//     shows the page as that type sees it (S, Machado et al. 2009, full severity).
//   - the reading ruler: a band over the page that follows the pointer and the keyboard focus, the rest dimmed. It
//     glides on the motion clock (essential: it is a reading aid, so it keeps following while animations are paused);
//     with reduced motion it jumps.
// Both sit in one "fx" layer (above the page, never taking input).
import { openLayer } from "../../dom/portal.ts";
import { listen } from "../../core/util.ts";
import { onFrame } from "../../motion/engine/clock.ts";
import { reducedMotion } from "../../motion/engine/prefs.ts";
import type { A11yPrefs, ColorFilter } from "./index.ts";

type M3 = readonly number[];
/** Colour-vision simulation matrices (linear RGB, row-major 3×3). */
const SIM: Record<"protanopia" | "deuteranopia" | "tritanopia", M3> = {
  protanopia: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deuteranopia: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  tritanopia: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
};
// where the lost difference is moved to (red–green types: into green and blue; tritan: into red and green)
const SHIFT: Record<keyof typeof SIM, M3> = {
  protanopia: [0, 0, 0, 0.7, 1, 0, 0.7, 0, 1],
  deuteranopia: [0, 0, 0, 0.7, 1, 0, 0.7, 0, 1],
  tritanopia: [1, 0, 0.7, 0, 1, 0.7, 0, 0, 0],
};
const mul = (a: M3, b: M3): number[] => Array.from({ length: 9 }, (_, k) => {
  const r = Math.floor(k / 3), c = k % 3;
  return (a[r * 3] as number) * (b[c] as number) + (a[r * 3 + 1] as number) * (b[3 + c] as number) + (a[r * 3 + 2] as number) * (b[6 + c] as number);
});
const I: M3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];

/** The 3×3 matrix of a colour-vision type: "simulate" (how it is seen) or "correct" (daltonized). */
export function colorMatrix(kind: keyof typeof SIM, mode: "correct" | "simulate"): number[] {
  const s = SIM[kind];
  if (mode === "simulate") return [...s];
  const err = I.map((v, i) => v - (s[i] as number));
  const fix = mul(SHIFT[kind], err);
  return I.map((v, i) => v + (fix[i] as number));
}
/** The `values` of an feColorMatrix (4×5) for a 3×3 matrix; alpha stays. */
export const matrixValues = (m: M3): string => {
  const r = (n: number): string => String(Math.round(n * 1e6) / 1e6);
  return [0, 1, 2].map((row) => `${r(m[row * 3] as number)} ${r(m[row * 3 + 1] as number)} ${r(m[row * 3 + 2] as number)} 0 0`).join(" ") + " 0 0 0 1 0";
};

const NS = "http://www.w3.org/2000/svg";
let host: HTMLElement | null = null, closeLayer: (() => void) | null = null;
let svg: SVGSVGElement | null = null, svgMode = "";
let ruler: HTMLElement | null = null, stopRuler: (() => void) | null = null;

const ensureHost = (): HTMLElement => {
  if (!host) {
    host = document.createElement("div");
    host.className = "m-a11y-fx";
    host.setAttribute("aria-hidden", "true");
    closeLayer = openLayer("fx", host);
  }
  return host;
};
const dropHost = (): void => { if (host && !svg && !ruler) { closeLayer?.(); closeLayer = null; host = null; } };

function filters(on: boolean, mode: "correct" | "simulate"): void {
  if (!on) { svg?.remove(); svg = null; svgMode = ""; return; }
  if (svg && svgMode === mode) return;
  svg?.remove();
  svg = document.createElementNS(NS, "svg") as SVGSVGElement;
  svg.setAttribute("class", "m-a11y-filters");
  svg.setAttribute("width", "0"); svg.setAttribute("height", "0"); svg.setAttribute("focusable", "false");
  for (const kind of Object.keys(SIM) as (keyof typeof SIM)[]) {
    const f = document.createElementNS(NS, "filter");
    f.setAttribute("id", `m-a11y-${kind}`);
    const m = document.createElementNS(NS, "feColorMatrix");
    m.setAttribute("type", "matrix");
    m.setAttribute("values", matrixValues(colorMatrix(kind, mode)));
    f.appendChild(m);
    svg.appendChild(f);
  }
  svgMode = mode;
  ensureHost().appendChild(svg);
}

function rulerOn(on: boolean): void {
  if (!on) { stopRuler?.(); stopRuler = null; ruler?.remove(); ruler = null; return; }
  if (ruler) return;
  const el = document.createElement("div");
  el.className = "m-a11y-ruler";
  ruler = el;
  ensureHost().appendChild(el);
  let y = -1, target = -1, loop: (() => void) | null = null;
  const draw = (): void => { el.style.setProperty("transform", `translateY(${Math.round(y)}px)`); };
  const step = (_t: number, dt: number): void => {
    y += (target - y) * (1 - Math.exp(-dt / 70));
    if (Math.abs(target - y) < 0.5) { y = target; loop?.(); loop = null; }
    draw();
  };
  const go = (to: number): void => {
    target = to;
    if (y < 0 || reducedMotion()) { y = to; draw(); el.classList.add("is-on"); return; }
    el.classList.add("is-on");
    loop ??= onFrame(step, { phase: "write", essential: true });
  };
  const onMove = (e: PointerEvent): void => { if (e.pointerType !== "touch") go(e.clientY); };
  const onFocus = (e: FocusEvent): void => {
    const r = (e.target as Element | null)?.getBoundingClientRect?.();
    if (r && r.height) go(r.top + r.height / 2);
  };
  const off = listen(document, { pointermove: onMove, focusin: onFocus }, { passive: true });
  stopRuler = () => { loop?.(); loop = null; off(); };
}

let held = 0, needed = false;
/** Bring the filters and the ruler in line with the preferences. */
export function sync(p: A11yPrefs, mode: "correct" | "simulate"): void {
  if (!globalThis.document?.body) return;
  needed = p.colorFilter in SIM;
  filters(needed || held > 0, mode);
  rulerOn(p.readingRuler);
  dropHost();
}
/** Keep the filters in the page while a picker previews them (counted: each `true` needs its `false`). */
export function holdFilters(on: boolean, mode: "correct" | "simulate"): void {
  if (!globalThis.document?.body) return;
  held = Math.max(0, held + (on ? 1 : -1));
  filters(needed || held > 0, mode);
  dropHost();
}
export type { ColorFilter };
