// PullToRefresh's moving part, loaded when the area mounts (a page that renders PullToRefresh gets it a moment later;
// march/ui does not carry it): the gesture (the swipe behavior: axis lock, veto while the list is scrolled, the click
// after a mouse pull swallowed), the settle on the motion engine, the refresh run, the haptic at the threshold and the
// indicator's looks — spinner (default), arrow (flips at the threshold), dots, blob (elastic drop) and ring (progress).
import { onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { val, on, clamp } from "../../../core/util.ts";
import { ownIcon } from "../../../ui/parts.ts";
import { refresh as refreshIcon } from "../../../icons/glyphs/refresh.ts";
import { arrowDown } from "../../../icons/glyphs/arrowDown.ts";
import { play } from "../../../motion/play.ts";
import { setStyle } from "../../../motion/env.ts";
import { swipeable, rubberBand } from "../../../behaviors/swipe/index.ts";
import { haptic, hapticOf } from "../../../behaviors/haptic/index.ts";
import type { PullParts, PullPhase, PullVariant } from "./index.ts";

const SVG = "http://www.w3.org/2000/svg";
const VARIANTS: readonly PullVariant[] = ["spinner", "arrow", "dots", "blob", "ring"];

/** Wire the gesture and the indicator; returns the refresh run (the keyboard button calls it). */
export function pull(c: PullParts): () => Promise<void> {
  const { props, phase, root, content, ind } = c;
  const threshold = Math.max(24, props.threshold ?? 72);
  const SETTLE = props.settle === false ? 0 : Math.max(0, props.settle ?? 260);
  const own = typeof props.indicator === "function";
  const kind: PullVariant | null = own ? null : VARIANTS.includes(props.variant as PullVariant) ? (props.variant as PullVariant) : "spinner";
  let spin: HTMLElement | null = null, arrow: HTMLElement | null = null, ring: SVGElement | null = null, arc: SVGElement | null = null;
  const dots: HTMLElement[] = [];
  let pulled = 0;
  let settle: { cancel(): void; finished: Promise<void> } | null = null, spinning: { cancel(): void }[] = [];

  const setPhase = (p: PullPhase): void => {
    const was = phase.peek();
    if (p === was) return;
    c.setPhase(p);
    if (p === "ready" && was === "pull") { const k = hapticOf(props.haptic, "light"); if (k) haptic(k); }
    // arrow: turns to point up past the threshold, back below it
    if (arrow && (p === "ready" || (was === "ready" && p === "pull"))) {
      const up = p === "ready";
      setStyle(arrow, { transform: `rotate(${up ? 180 : 0}deg)` });
      if (SETTLE) play(arrow, [{ transform: `rotate(${up ? 0 : 180}deg)` }, { transform: `rotate(${up ? 180 : 0}deg)` }], { duration: 220, easing: "easeOutBack", fill: "none" });
    }
  };

  // the indicator's transform for a pull of `d` px: it rides down and grows; the blob stretches like a drop past the threshold
  const indT = (d: number): string => {
    const k = Math.min(1, d / threshold);
    if (kind !== "blob") return `translate3d(0, ${d}px, 0) scale(${0.6 + 0.4 * k})`;
    const over = Math.max(0, d - threshold * 0.6) / threshold;
    const sy = 1 + Math.min(0.55, over * 0.7), sx = 1 - Math.min(0.22, over * 0.28);
    return `translate3d(0, ${d}px, 0) scale(${(0.6 + 0.4 * k) * sx}, ${(0.6 + 0.4 * k) * sy})`;
  };
  // the parts that show progress follow the pull directly (the finger drives them, nothing animates)
  const paint = (d: number): void => {
    pulled = d;
    const k = Math.min(1, d / threshold);
    setStyle(content, { transform: d ? `translate3d(0, ${d}px, 0)` : null });
    if (ind) setStyle(ind, { transform: indT(d), opacity: d ? String(k) : null });
    if (spinning.length) return;
    if (spin) setStyle(spin, { transform: `rotate(${Math.round(k * 270)}deg)` });
    if (arc) setStyle(arc, { strokeDashoffset: String(1 - 0.85 * k) });
    dots.forEach((dot, i) => { const s = clamp(k * 3 - i, 0, 1); setStyle(dot, { transform: `scale(${s})`, opacity: String(s) }); });
  };
  // settle both layers to `d` on the motion engine (inline end state first, then animate from the current one)
  const to = (d: number): Promise<void> => {
    settle?.cancel();
    const from = pulled, k0 = Math.min(1, from / threshold), k1 = Math.min(1, d / threshold);
    paint(d);
    if (!SETTLE) return Promise.resolve();
    const a = play(content, [{ transform: `translate3d(0, ${from}px, 0)` }, { transform: `translate3d(0, ${d}px, 0)` }], { duration: SETTLE, easing: "easeOutCubic", fill: "none" });
    // the blob springs back into a round drop
    if (ind) play(ind, [{ transform: indT(from), opacity: k0 }, { transform: indT(d), opacity: k1 }], { duration: SETTLE, easing: kind === "blob" ? "easeOutBack" : "easeOutCubic", fill: "none" });
    settle = a;
    return a.finished;
  };
  const touchPolicy = (): void => { setStyle(root, { touchAction: root.scrollTop <= 0 && !val(props.disabled) ? "pan-x pan-down" : "pan-x pan-y" }); };

  // the busy animation of each look (all essential: they report progress, so reduced motion keeps them)
  const busy = (): { cancel(): void }[] => {
    const loop = { iterations: Infinity, essential: true } as const;
    if (kind === "dots") return dots.map((dot, i) => { setStyle(dot, { transform: "scale(1)", opacity: "1" }); return play(dot, [{ transform: "translateY(0) scale(1)" }, { transform: "translateY(-5px) scale(1.15)" }, { transform: "translateY(0) scale(1)" }], { ...loop, duration: 640, delay: i * 110, easing: "ease-in-out" }); });
    if (kind === "ring" && ring) { if (arc) setStyle(arc, { strokeDashoffset: "0.75" }); return [play(ring, [{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }], { ...loop, duration: 900, easing: "linear" })]; }
    const out = spin ? [play(spin, [{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }], { ...loop, duration: 800, easing: "linear" })] : [];
    if (kind === "blob" && ind) out.push(play(ind, [{ scale: "1" }, { scale: "1.08" }, { scale: "1" }], { ...loop, duration: 900, easing: "ease-in-out" }));
    return out;
  };

  const run = async (): Promise<void> => {
    if (phase.peek() === "refreshing") return;
    setPhase("refreshing");
    spinning = busy();
    void to(threshold * 0.8);
    try { await (props.onRefresh ? props.onRefresh() : new Promise((r) => setTimeout(r, 600))); } catch { /* the caller reports its own errors; the indicator still finishes */ }
    spinning.forEach((s) => s.cancel()); spinning = [];
    await to(0);
    setPhase("idle");
  };

  swipeable(root, {
    axis: "y", ignore: "input, textarea, select, [contenteditable]",
    onPress: () => !val(props.disabled) && phase.peek() !== "refreshing" && !(root.scrollTop > 0),
    accept: (p) => p.dy > 0 && !(root.scrollTop > 0),
    onStart: () => { settle?.cancel(); },
    onMove: (p) => {
      const d = Math.max(0, p.dy);
      // resistance: 1:2 up to the threshold, then the rubber band
      const r = d / 2 <= threshold ? d / 2 : threshold + rubberBand(d / 2 - threshold);
      paint(r);
      setPhase(r >= threshold ? "ready" : "pull");
    },
    onEnd: () => { if (pulled >= threshold) void run(); else { void to(0); setPhase("idle"); } },
  });
  on(root, "scroll", touchPolicy);
  touchPolicy();
  onCleanup(() => { settle?.cancel(); spinning.forEach((s) => s.cancel()); });

  // the look inside the indicator (an own `indicator` function draws its content itself, in index.ts)
  if (ind && kind) {
    const spinner = (): Element => h("span", { class: "m-ptr-spin", ref: (x: HTMLElement) => { spin = x; } }, ownIcon(props.icon, refreshIcon, "m-ptr-icon")) as Element;
    if (kind !== "spinner") ind.classList.add(`is-${kind}`);
    if (kind === "arrow") ind.append(h("span", { class: "m-ptr-arrow-glyph", ref: (x: HTMLElement) => { arrow = x; } }, ownIcon(undefined, arrowDown, "m-ptr-icon")) as Element, spinner());
    else if (kind === "dots") ind.append(h("span", { class: "m-ptr-dots" }, [0, 1, 2].map(() => h("span", { class: "m-ptr-dot", ref: (x: HTMLElement) => { dots.push(x); } }))) as Element);
    else if (kind === "ring") {
      const svg = globalThis.document.createElementNS(SVG, "svg");
      svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("class", "m-ptr-ring");
      for (const cls of ["m-ptr-ring-track", "m-ptr-ring-arc"]) {
        const ci = globalThis.document.createElementNS(SVG, "circle");
        ci.setAttribute("cx", "12"); ci.setAttribute("cy", "12"); ci.setAttribute("r", "9"); ci.setAttribute("pathLength", "1"); ci.setAttribute("class", cls);
        svg.append(ci);
        if (cls === "m-ptr-ring-arc") arc = ci;
      }
      ring = svg;
      ind.append(svg);
    } else ind.append(spinner());
  }
  return run;
}
