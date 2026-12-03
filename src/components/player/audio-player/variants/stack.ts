// "stack": the queue as a pile of cards. The top card is the track playing (cover, title, play); the next ones peek
// out under it. Swipe the top card away (either side) and the next track comes up; a short drag springs back.
// The gesture is the swipe behavior (axis lock, velocity, tap stays a tap); the fly-out and the return run on the engine.
import "./stack.css";
import { computed, onCleanup } from "../../../../core/reactive.ts";
import { h } from "../../../../dom/h.ts";
import { isRtl } from "../../../../core/util.ts";
import { play } from "../../../../motion/play.ts";
import { setStyle } from "../../../../motion/env.ts";
import { swipeable } from "../../../../behaviors/swipe/index.ts";
import { Picture } from "../../../media/picture/index.ts";
import { Cover, Meta, SeekRow, Transport, type Ctx } from "../shared.ts";

export function stack(ctx: Ctx): Element {
  const q = ctx.queue;
  const behind = computed(() => (q ? q.upNext().slice(0, 2) : []));
  const top = h("div", { class: "m-ap-card m-ap-card-top" },
    h("span", { class: "m-sr-only" }, () => ctx.text("swipe")),
    Cover(ctx, "m-ap-cover-card"),
    Meta(ctx),
    SeekRow(ctx, { size: "sm" })) as HTMLElement;
  if (q) {
    let w = 1;
    onCleanup(swipeable(top, {
      axis: "x",
      onStart: () => { w = top.getBoundingClientRect().width || 300; },
      onMove: (p) => setStyle(top, { transform: `translateX(${p.dx}px) rotate(${(p.dx / w) * 12}deg)` }),
      onEnd: (p, cancelled) => {
        const go = !cancelled && ctx.hasNext() && (Math.abs(p.dx) > w * 0.3 || Math.abs(p.vx) > 0.6);
        const from = { transform: `translateX(${p.dx}px) rotate(${(p.dx / w) * 12}deg)` };
        if (!go) { if (ctx.still()) setStyle(top, { transform: null }); else play(top, [from, { transform: "none" }], { duration: 420, easing: "spring", fill: "none" }); setStyle(top, { transform: null }); return; }
        const side = Math.sign(p.dx || (isRtl(top) ? -1 : 1));
        const done = (): void => { setStyle(top, { transform: null, opacity: null }); ctx.next(); if (!ctx.still()) play(top, [{ transform: "scale(.92) translateY(14px)", opacity: 0.6 }, { transform: "none", opacity: 1 }], { duration: 320, easing: "out" }); };
        if (ctx.still()) { done(); return; }
        void play(top, [from, { transform: `translateX(${side * w * 1.3}px) rotate(${side * 24}deg)`, opacity: 0 }], { duration: 260, easing: "in", fill: "forwards" }).finished.then(done);
      },
    }));
  }
  return h("div", { class: "m-ap-body" },
    h("div", { class: "m-ap-pile" },
      () => behind().map((it, i) => h("div", { class: `m-ap-card m-ap-card-back m-ap-card-${i + 1}`, "aria-hidden": "true" },
        it.cover ? h(Picture, { src: it.cover, alt: "", fit: "cover", class: "m-ap-card-art" }) : null)).reverse(),
      top),
    Transport(ctx, { size: "lg" }));
}
